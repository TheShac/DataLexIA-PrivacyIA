import type { Request, Response } from "express";
import { Readable } from "node:stream";
import { Agent, fetch, FormData as UndiciFormData, type RequestInit, type Response as UpstreamResponse } from "undici";
import { env } from "#src/config/env.js";

// El modelo local es lento. La revisión de documentos usa su propio máximo (env.complianceTimeoutMinutes).
const TIMEOUT_MS = 30 * 60 * 1000;

// fetch corta por su cuenta a los 5 minutos sin cabeceras o sin datos; se desactiva para que mande TIMEOUT_MS.
const dispatcher = new Agent({ headersTimeout: 0, bodyTimeout: 0 });

/** undici no reconoce el FormData global de Node: se copia al suyo. */
const toUndiciForm = (form: FormData): UndiciFormData => {
  const copy = new UndiciFormData();
  for (const [name, value] of form) copy.append(name, value);
  return copy;
};

/** Cabecera con la clave de FastAPI; la clave vive solo en el Backend y nunca llega al navegador. */
const apiKeyHeader = (): Record<string, string> => (env.fastapiApiKey ? { "x-api-key": env.fastapiApiKey } : {});

/**
 * Reenvía la petición a FastAPI y devuelve su respuesta tal cual (status, content-type y cuerpo).
 * - JSON: se vuelve a serializar el body ya parseado por express.json().
 * - multipart (subida de archivos): se reenvía el stream original sin parsearlo.
 */
export async function forward(req: Request, res: Response, path: string): Promise<void> {
  const url = new URL(env.fastapiUrl + path);
  for (const [key, value] of Object.entries(req.query)) {
    if (typeof value === "string") url.searchParams.set(key, value);
  }

  const init: RequestInit & { duplex?: "half" } = {
    method: req.method,
    dispatcher,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  };

  if (req.method !== "GET" && req.method !== "DELETE") {
    const contentType = req.headers["content-type"] ?? "";
    if (contentType.startsWith("multipart/")) {
      init.headers = {
        "content-type": contentType,
        ...(req.headers["content-length"] && { "content-length": req.headers["content-length"] }),
      };
      init.body = Readable.toWeb(req) as unknown as ReadableStream;
      init.duplex = "half";
    } else {
      init.headers = { "content-type": "application/json" };
      init.body = JSON.stringify(req.body ?? {});
    }
  }

  init.headers = { ...(init.headers as Record<string, string> | undefined), ...apiKeyHeader() };

  let upstream: UpstreamResponse;
  try {
    upstream = await fetch(url, init);
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    res.status(timedOut ? 504 : 502).json({
      error: timedOut ? "FastAPI tardó demasiado en responder" : `No se pudo conectar con FastAPI en ${env.fastapiUrl}`,
    });
    return;
  }

  res.status(upstream.status);
  res.type(upstream.headers.get("content-type") ?? "application/json");
  res.send(Buffer.from(await upstream.arrayBuffer()));
}

export interface RagResult<T = any> {
  status: number;
  ok: boolean;
  body: T;
}

/**
 * Llamada interna a FastAPI (sin reenviar al cliente). Lanza 502/504 si FastAPI no responde;
 * si responde con error HTTP devuelve { ok: false } para que el llamador decida.
 */
export async function ragCall<T = any>(method: "GET" | "POST" | "DELETE", path: string, payload?: FormData | Record<string, unknown>, timeoutMs = TIMEOUT_MS): Promise<RagResult<T>> {
  let upstream: UpstreamResponse;
  try {
    const isForm = payload instanceof FormData;
    upstream = await fetch(env.fastapiUrl + path, {
      method,
      headers: { ...(payload && !isForm ? { "content-type": "application/json" } : {}), ...apiKeyHeader() },
      body: payload ? (isForm ? toUndiciForm(payload) : JSON.stringify(payload)) : undefined,
      dispatcher,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    throw Object.assign(new Error(timedOut ? "FastAPI tardó demasiado en responder" : `No se pudo conectar con FastAPI en ${env.fastapiUrl}`), {
      status: timedOut ? 504 : 502,
    });
  }
  const text = await upstream.text();
  let body: any = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* respuesta no JSON: se deja como texto */
  }
  return { status: upstream.status, ok: upstream.ok, body };
}

/**
 * Como ragCall (POST con JSON), pero entrega la respuesta sin leer, para consumirla a medida que llega.
 * `signal` permite cortar la generación si el cliente se desconecta.
 */
export async function ragStream(path: string, payload: Record<string, unknown>, signal: AbortSignal): Promise<UpstreamResponse> {
  try {
    return await fetch(env.fastapiUrl + path, {
      method: "POST",
      headers: { "content-type": "application/json", ...apiKeyHeader() },
      body: JSON.stringify(payload),
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      dispatcher,
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    throw Object.assign(new Error(timedOut ? "FastAPI tardó demasiado en responder" : `No se pudo conectar con FastAPI en ${env.fastapiUrl}`), {
      status: timedOut ? 504 : 502,
    });
  }
}

/** Convierte un cuerpo NDJSON (un objeto JSON por línea) en objetos, a medida que llegan. */
export async function* readNdjson(body: ReadableStream<Uint8Array>): AsyncGenerator<any> {
  const decoder = new TextDecoder();
  let pending = "";
  for await (const chunk of body as unknown as AsyncIterable<Uint8Array>) {
    pending += decoder.decode(chunk, { stream: true });
    const lines = pending.split("\n");
    pending = lines.pop()!; // la última puede estar a medias
    for (const line of lines) if (line.trim()) yield JSON.parse(line);
  }
  if (pending.trim()) yield JSON.parse(pending);
}
