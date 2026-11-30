import { Router } from "express";
import { and, desc, eq, inArray, lt, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "#src/config/db.js";
import { authMiddleware, requirePermission } from "#src/middlewares/auth.middleware.js";
import { users } from "#src/modules/users/schema/users.schema.js";
import { auditLog } from "#src/modules/auth/schema/auth.schema.js";
import { documents } from "#src/modules/documents/schema/documents.schema.js";
import { analyses, findings } from "#src/modules/analyses/schema/analyses.schema.js";

/**
 * Solo lo que importa para el seguimiento: quién pidió análisis, qué decidió cada revisor sobre un hallazgo
 * y los cambios a la base de conocimiento. Inicios de sesión, vistas de archivos, chat, etc. no se listan.
 */
const TRACKED_ACTIONS = [
  "analysis.request",
  "finding.review",
  "document.upload",
  "document.update",
  "document.enable",
  "document.disable",
  "document.archive",
  "document.delete",
];

const router = Router();
router.use(authMiddleware, requirePermission("audit.read"));

const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  before: z.coerce.number().int().positive().optional(), // id del último registro ya recibido (paginación)
  action: z.enum(TRACKED_ACTIONS as [string, ...string[]]).optional(),
  userId: z.coerce.number().int().positive().optional(),
});

/* Bitácora de auditoría, del registro más reciente al más antiguo. Paginada con `before`. */
router.get("/", async (req, res, next) => {
  try {
    const q = listQuery.safeParse(req.query);
    if (!q.success) return res.status(400).json({ error: q.error.flatten() });
    const { limit, before, action, userId } = q.data;

    const conds = [inArray(auditLog.action, TRACKED_ACTIONS), before && lt(auditLog.id, before), action && eq(auditLog.action, action), userId && eq(auditLog.userId, userId)].filter(
      (c): c is SQL => typeof c === "object",
    );
    const rows = await db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        entityType: auditLog.entityType,
        entityId: auditLog.entityId,
        details: auditLog.details,
        ip: auditLog.ip,
        createdAt: auditLog.createdAt,
        userId: auditLog.userId,
        userName: users.fullName,
      })
      .from(auditLog)
      .leftJoin(users, eq(users.id, auditLog.userId))
      .where(and(...conds))
      .orderBy(desc(auditLog.id))
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    // A qué documento (y análisis) se refiere cada registro: análisis solicitados y hallazgos revisados.
    const ids = (action: string) => page.filter((r) => r.action === action && r.entityId && /^\d+$/.test(r.entityId)).map((r) => Number(r.entityId));
    const analysisIds = ids("analysis.request");
    const findingIds = ids("finding.review");
    const byAnalysis = new Map<number, { documentTitle: string }>();
    const byFinding = new Map<number, { analysisId: number; documentTitle: string }>();
    if (analysisIds.length) {
      const r = await db
        .select({ id: analyses.id, documentTitle: documents.title })
        .from(analyses)
        .innerJoin(documents, eq(documents.id, analyses.documentId))
        .where(inArray(analyses.id, analysisIds));
      for (const x of r) byAnalysis.set(x.id, { documentTitle: x.documentTitle });
    }
    // Títulos de la base de conocimiento (los eliminados ya no existen: su título queda en los detalles).
    const docIds = page.filter((r) => r.action.startsWith("document.") && r.entityId && /^\d+$/.test(r.entityId)).map((r) => Number(r.entityId));
    const docTitles = new Map<number, string>();
    if (docIds.length) {
      for (const x of await db.select({ id: documents.id, title: documents.title }).from(documents).where(inArray(documents.id, docIds))) docTitles.set(x.id, x.title);
    }
    if (findingIds.length) {
      const r = await db
        .select({ id: findings.id, analysisId: analyses.id, documentTitle: documents.title })
        .from(findings)
        .innerJoin(analyses, eq(analyses.id, findings.analysisId))
        .innerJoin(documents, eq(documents.id, analyses.documentId))
        .where(inArray(findings.id, findingIds));
      for (const x of r) byFinding.set(x.id, { analysisId: x.analysisId, documentTitle: x.documentTitle });
    }

    res.json({
      items: page.map((r) => {
        const n = r.entityId && /^\d+$/.test(r.entityId) ? Number(r.entityId) : NaN;
        const d = (r.details ?? {}) as Record<string, unknown>;
        const hit = r.action === "analysis.request" ? byAnalysis.get(n) : r.action === "finding.review" ? byFinding.get(n) : undefined;
        return {
          id: r.id,
          action: r.action,
          userName: r.userName,
          createdAt: r.createdAt,
          decision: r.action === "finding.review" ? (d.decision as string | undefined) : undefined,
          analysisId: r.action === "analysis.request" ? n : (hit as { analysisId?: number } | undefined)?.analysisId,
          // Los documentos de la base de conocimiento guardan su título en los detalles; los análisis, en su documento.
          documentTitle: hit?.documentTitle ?? docTitles.get(n) ?? (d.title as string | undefined) ?? (d.filename as string | undefined),
        };
      }),
      hasMore,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
