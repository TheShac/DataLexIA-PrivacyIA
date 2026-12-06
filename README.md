# DataLexIA · Privacy IA

Plataforma para detectar riesgos y brechas de protección de datos (Ley N° 21.719) en documentos, citando el artículo y
el pasaje que respaldan cada hallazgo. La IA corre en el propio equipo con [Ollama](https://ollama.com).

> El resultado lo genera un modelo local de 7B: indica qué revisar, **no reemplaza una revisión legal**.

![Página de presentación de Privacy IA](docs/img/inicio.jpg)

## Qué hace

- **Análisis de cumplimiento** de PDF, Word (`.docx`) o texto, en segundo plano y de a un documento a la vez.
- **Vista previa** del documento con los hallazgos marcados según su gravedad (alta, media, leve).
- **Revisión humana** de cada hallazgo: aprobar, modificar, rechazar o enviar a segunda revisión, con su historial.
- **Mitigaciones** propuestas por la IA, **reporte** resumen y **borrador de DPIA** (descargable en Markdown).
- **Chat normativo** en una burbuja presente en todas las pantallas: responde por partes y muestra sus fuentes.
- **Calificación** de hallazgos y respuestas (puntaje, corrección y comentario).
- **Base de conocimiento**: cargar leyes y documentos, versionarlos, ver, autorizar, archivar o eliminar.
- **Historial** de análisis y **registro de auditoría**.
- **Usuarios, roles y permisos**, con bloqueo temporal tras 5 intentos fallidos de acceso.
- Página de presentación pública en `/inicio`.

## Arquitectura

```mermaid
flowchart LR
    U([Usuario]) --> FE

    subgraph repo1["Repositorio DataLexIA-PrivacyIA"]
        FE["Frontend<br/>React + Vite"]
        BE["Backend<br/>Express + TypeScript"]
    end

    subgraph repo2["Repositorio fastapi-app"]
        RAG["FastAPI<br/>RAG y revisión"]
    end

    FE -->|"/api"| BE
    BE --> RAG
    BE --> MY[("MySQL<br/>usuarios, catálogo, análisis,<br/>chat y auditoría")]
    BE --> FS[("Disco<br/>archivos originales")]
    RAG --> PG[("PostgreSQL + pgvector<br/>fragmentos y vectores")]
    RAG --> OL["Ollama (local)<br/>qwen2.5:7b · bge-m3"]
```

| Pieza                                          | Tecnología                                                | Guarda                                                                                              |
| ---------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `Frontend/`                                  | React 19, Vite                                             | nada (solo el token de sesión en el navegador)                                                     |
| `Backend/`                                   | Node, Express, TypeScript, Drizzle                         | usuarios, catálogo, análisis, hallazgos, chat y auditoría en MySQL; archivos originales en disco |
| `fastapi-app` (**repositorio aparte**) | Python, FastAPI                                            | fragmentos y vectores en PostgreSQL                                                                 |
| Ollama                                         | `qwen2.5:7b` (chat y revisión), `bge-m3` (embeddings) | los modelos                                                                                         |

El navegador habla solo con el Backend; nunca directamente con FastAPI.

### Cómo se hace un análisis

El Backend responde de inmediato y procesa los análisis en una cola, de a uno. La pantalla consulta el avance cada
5 segundos.

```mermaid
sequenceDiagram
    actor U as Usuario
    participant FE as Frontend
    participant BE as Backend
    participant RAG as FastAPI
    participant OL as Ollama
    participant PG as pgvector

    U->>FE: Sube un documento
    FE->>BE: POST /api/analyses
    BE->>BE: Guarda el original y encola
    BE-->>FE: 202 (análisis pendiente)

    BE->>RAG: POST /compliance
    RAG->>RAG: Extrae el texto y lo separa en párrafos
    RAG->>OL: Vectores de los párrafos (bge-m3)
    loop Cada párrafo
        RAG->>PG: Artículos de la ley más parecidos
        RAG->>OL: ¿Cumple? (qwen2.5:7b)
    end
    RAG->>OL: ¿Qué falta en el documento completo?
    RAG-->>BE: Incumplimientos por gravedad
    BE->>BE: Guarda y prioriza los hallazgos

    loop Hasta que termine
        FE->>BE: GET /api/analyses/:id
        BE-->>FE: Estado y hallazgos
    end
    FE-->>U: Documento con los hallazgos marcados
```

Si ningún artículo se parece a un párrafo, FastAPI lo marca como "no aplica" sin consultar al modelo de chat.

### Cómo responde el chat

```mermaid
sequenceDiagram
    actor U as Usuario
    participant FE as Frontend
    participant BE as Backend
    participant RAG as FastAPI
    participant OL as Ollama

    U->>FE: Escribe una pregunta
    FE->>BE: POST /api/chat/ask/stream
    BE->>RAG: POST /ask/stream
    RAG->>RAG: Busca los fragmentos más parecidos
    RAG-->>BE: Fuentes
    RAG->>OL: Pregunta con esos fragmentos
    loop Mientras el modelo escribe
        OL-->>RAG: Trozo de texto
        RAG-->>BE: delta
        BE-->>FE: delta
        FE-->>U: Se va mostrando la respuesta
    end
    RAG-->>BE: done
    BE->>BE: Guarda la conversación
    BE-->>FE: done (permite calificar)
```

## Antes de empezar

Clona los dos repositorios **uno al lado del otro**:

```
GitHub/
├── DataLexIA-PrivacyIA/
└── fastapi-app/
```

Instala Ollama y descarga los modelos (unos 6 GB):

```powershell
ollama pull bge-m3
```

```powershell
ollama pull qwen2.5:7b
```

Hay dos formas de levantar el sistema: **con contenedores** (todo junto) o **en desarrollo** (cada servicio por separado).

---

## Opción A: contenedores con Podman

Levanta la web, el backend, FastAPI, MySQL y PostgreSQL. **Ollama no va en contenedor**: corre en el equipo para usar
la GPU y los modelos ya descargados.

```mermaid
flowchart LR
    B([Navegador]) -->|"localhost:80"| WEB

    subgraph podman["Podman · compose.yaml"]
        WEB["web<br/>nginx + Frontend compilado"]
        BE["backend :3000"]
        MIG["migrate<br/>se ejecuta una vez"]
        RAG["rag :8000"]
        MY[("mysql")]
        PG[("postgres + pgvector")]
        WEB -->|"/api"| BE
        BE --> RAG
        BE --> MY
        MIG -->|"tablas, roles y admin"| MY
        RAG --> PG
    end

    subgraph host["Tu equipo"]
        OL["Ollama :11434"]
    end

    RAG -->|"OLLAMA_URL"| OL
```

Solo el puerto web queda publicado, y únicamente en `127.0.0.1`. Los datos se guardan en volúmenes: `mysql-data`,
`postgres-data`, `backend-storage` y `rag-logs`.

**Requisitos:** [Podman](https://podman.io) con un proveedor de `compose` (`podman-compose` o `docker-compose`) y Ollama.

**1.** El `Containerfile` de FastAPI está por ahora en la rama `feature/contenedores-podman` de `fastapi-app`
(cuando se integre a `main`, este paso deja de ser necesario):

```powershell
git -C ..\fastapi-app switch feature/contenedores-podman
```

**2.** En la raíz de este repositorio, crea el `.env` y complétalo:

```powershell
Copy-Item .env.example .env
```

| Variable                                            | Para qué                                                          |
| --------------------------------------------------- | ------------------------------------------------------------------ |
| `MYSQL_ROOT_PASSWORD`, `POSTGRES_PASSWORD`      | claves de las bases de datos                                       |
| `JWT_SECRET`                                      | firma de las sesiones                                              |
| `RAG_API_KEY`                                     | clave entre el Backend y FastAPI                                   |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | primer administrador (clave de 8 caracteres o más)                |
| `HTTP_PORT`                                       | puerto web, opcional (por defecto 80)                              |
| `OLLAMA_URL`                                      | dirección de Ollama vista desde los contenedores, opcional        |
| `FASTAPI_DIR`                                     | ruta de `fastapi-app`, opcional (por defecto `../fastapi-app`) |

Usa claves **sin símbolos** (van dentro de una URL). Para generar una:

```powershell
python -c "import secrets; print(secrets.token_hex(24))"
```

**3.** Solo en Windows, si Ollama escucha únicamente en `127.0.0.1`, activa la red en modo usuario:

```powershell
podman machine stop; podman machine set --user-mode-networking=true; podman machine start
```

y añade en `.env`:

```
OLLAMA_URL=http://192.168.127.254:11434
```

**4.** Con Ollama abierto, construye y levanta:

```powershell
podman compose up -d --build
```

Abre **http://localhost**. Las tablas, los roles y el primer administrador se crean solos.

**Uso diario**

```powershell
podman compose ps
```

```powershell
podman compose logs -f backend
```

```powershell
podman compose down
```

`down` conserva los datos. **`podman compose down -v` borra las bases de datos y los archivos guardados.**

---

## Opción B: desarrollo local

**Requisitos:** Node 24, pnpm 11, Python 3.14, MySQL 8, PostgreSQL 18 con
[pgvector](https://github.com/pgvector/pgvector#windows) y Ollama.

### 1. FastAPI (en `fastapi-app`)

La instalación completa está en su README. La primera vez:

```powershell
python -m venv .venv; .\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h 127.0.0.1 -f setup_db.sql
```

```powershell
Copy-Item .env.example .env
```

Para arrancarla:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir app
```

Comprueba http://127.0.0.1:8000/health: debe decir `"status":"ok"`.

### 2. Backend (en `Backend/`)

Crea la base de datos (una sola vez):

```powershell
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p -e "CREATE DATABASE datalexia"
```

Instala y configura:

```powershell
pnpm install
```

```powershell
Copy-Item .env.example .env
```

| Variable                                            | Para qué                                                          |
| --------------------------------------------------- | ------------------------------------------------------------------ |
| `DATABASE_URL`                                    | conexión a MySQL                                                  |
| `JWT_SECRET`, `JWT_EXPIRES_SECONDS`             | sesiones (por defecto duran 8 horas)                               |
| `FASTAPI_URL`                                     | dirección de FastAPI (por defecto `http://127.0.0.1:8000`)      |
| `FASTAPI_API_KEY`                                 | igual que `RAG_API_KEY` de FastAPI; vacía en ambos si no se usa |
| `COMPLIANCE_TIMEOUT_MINUTES`                      | máximo por revisión (por defecto 180)                            |
| `STORAGE_DIR`                                     | carpeta de los archivos originales (por defecto `storage`)       |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | primer administrador                                               |

Crea las tablas, los roles y el administrador, y arranca (puerto 3000):

```powershell
pnpm db:migrate
```

```powershell
pnpm db:seed
```

```powershell
pnpm dev
```

### 3. Frontend (en `Frontend/`)

```powershell
pnpm install
```

```powershell
pnpm dev
```

Abre **http://localhost:5173**. Vite reenvía `/api` al Backend.

---

## Primer uso

1. Ingresa con el administrador.
2. En **Administración → Base de conocimiento**, elige el tipo **Ley** y sube la normativa. **Sin al menos una ley
   cargada, los análisis fallan.**
3. En **Documentos**, sube los archivos a revisar (hasta 50 MB cada uno) e inicia el análisis.
4. En **Análisis**, revisa los hallazgos sobre el documento y valida cada uno. Los hallazgos de "Todo el documento"
   son cosas que faltan, por eso no aparecen marcados en el texto.
5. En **Reportes**, consulta el resumen y el borrador de DPIA.

## Roles

| Rol               | Puede                                                                      |
| ----------------- | -------------------------------------------------------------------------- |
| Administrador     | todo                                                                       |
| Analista          | cargar documentos, ejecutar y consultar análisis, usar el chat, calificar |
| Gestor documental | cargar y gestionar la base de conocimiento, usar el chat                   |
| Revisor           | consultar análisis, revisar hallazgos, usar el chat, calificar            |
| Auditor           | consultar documentos, análisis y auditoría                               |
| Dirección        | consultar análisis                                                        |

Los permisos se definen en [seed-admin.ts](Backend/src/config/seed-admin.ts).

## API del Backend

Todas bajo `/api`. Salvo el login, requieren `Authorization: Bearer <token>` y el permiso del rol.

| Ruta                                                                 | Qué hace                                       |
| -------------------------------------------------------------------- | ----------------------------------------------- |
| `POST /auth/login` · `POST /auth/logout` · `GET /auth/me`    | sesión                                         |
| `POST /auth/change-password`                                 | cambiar la propia contraseña                   |
| `GET, POST /users` · `PATCH /users/:id` · `GET /users/roles` | usuarios y roles                                |
| `GET, POST /documents` · `GET, PATCH, DELETE /documents/:id`    | base de conocimiento (`DELETE` archiva)       |
| `POST /documents/:id/enable` · `/disable`                       | autorizar como fuente                           |
| `GET /documents/:id/file` · `DELETE /documents/:id/permanent`   | ver el original · eliminar definitivamente     |
| `GET, POST /analyses` · `GET /analyses/:id`                     | solicitar y consultar análisis                 |
| `GET /analyses/:id/file` · `GET /analyses/:id/dpia`             | original · borrador de DPIA (`?format=md`)   |
| `POST /analyses/:id/mitigations` · `/prioritize`                | mitigaciones y prioridades                      |
| `POST /findings/:id/review` · `GET /findings/:id/reviews`       | revisión de hallazgos                          |
| `POST /chat/ask/stream` · `POST /chat/ask`                      | preguntar (por partes o completa)               |
| `GET /chat/conversations` · `/chat/conversations/:id`           | conversaciones guardadas                        |
| `GET, POST /feedback`                                              | calificaciones                                  |
| `GET /audit`                                                       | registro de auditoría, paginado                |
| `GET /rag/health`                                                  | estado de FastAPI, PostgreSQL, Ollama y modelos |

La API de FastAPI está documentada en su repositorio y en http://127.0.0.1:8000/docs.

## Estructura

```
Backend/
  src/
    config/        variables, conexión, migración y datos iniciales
    middlewares/   autenticación, permisos, subida de archivos y errores
    modules/       auth, users, documents, analyses, findings, chat, feedback, audit, rag
  drizzle/         migraciones de MySQL
Frontend/
  src/
    api/           cliente HTTP
    auth/          sesión
    components/    chat, vista previa, revisión y piezas comunes
    lib/           utilidades (marcado de hallazgos, dibujo de documentos, formato)
    pages/         Landing, Login, Upload, Analysis, History, Reports, Admin
nginx/
  Containerfile          compila el Frontend y lo sirve (contenedores)
  nginx.container.conf   configuración usada por compose.yaml
  nginx.conf             proxy opcional para desarrollo
compose.yaml       servicios de los contenedores
```

Si cambias un esquema (`Backend/src/modules/**/schema/`), genera la migración con `pnpm db:generate` y aplícala con
`pnpm db:migrate`.

Antes de subir cambios: `pnpm build` en `Backend/`, y `pnpm lint` y `pnpm build` en `Frontend/`.

## Datos y privacidad

- Los modelos corren en el equipo: **los documentos no se envían a servicios de IA externos**. La interfaz sí carga su
  tipografía desde Google Fonts.
- FastAPI **anonimiza** los documentos de la base de conocimiento antes de indexarlos (las leyes no). La anonimización
  puede dejar datos sin tapar.
- El Backend **guarda los archivos originales sin anonimizar** (para la vista previa) en `Backend/storage/`, o en el
  volumen `backend-storage` con contenedores. La carpeta está fuera de git.
- Esos archivos **no se borran solos**. Se eliminan al borrar definitivamente un documento de la base de conocimiento
  que no tenga análisis; los originales de los análisis se conservan.

## Problemas frecuentes

| Síntoma                                          | Qué revisar                                                            |
| ------------------------------------------------- | ----------------------------------------------------------------------- |
| El chat o los análisis no responden              | que Ollama esté abierto y `/health` de FastAPI diga `ok`           |
| El chat responde 404                              | FastAPI está corriendo una versión antigua: reiníciala               |
| "No hay leyes cargadas"                           | sube una ley desde Administración                                      |
| FastAPI no arranca                                | que PostgreSQL esté iniciado y tenga la extensión `vector`          |
| "Sin vista previa"                                | el original no está guardado: vuelve a subir el mismo archivo          |
| Contenedores sin acceso a Ollama                  | revisa `OLLAMA_URL` y el paso 3 de la opción A                       |
| Cambiaste una clave en `.env` y no tiene efecto | las claves de las bases y del administrador solo se aplican al crearlas |

## Limitaciones conocidas

- El chat busca en las leyes y en los documentos indexados por igual.
- Autorizar un documento o definir su vigencia todavía no cambia lo que consulta la IA.
- El chat no recuerda las preguntas anteriores ni permite reabrir conversaciones desde la interfaz.
- En documentos largos, la búsqueda de omisiones solo lee los primeros 12.000 caracteres.
- Un párrafo que el modelo no logra evaluar no se refleja en el resultado del análisis.
- No hay reconocimiento de texto en imágenes: un PDF escaneado no se puede analizar.
- Los `.doc` antiguos no se pueden leer: guárdalos como `.docx` o PDF.
- Todavía no hay pruebas automatizadas.
