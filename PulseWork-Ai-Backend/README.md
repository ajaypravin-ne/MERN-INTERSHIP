# PulseWork AI — Backend

Express and MongoDB API for the PulseWork AI team wellbeing command center. The repository follows the `PulseWork-Ai-Backend` structure from the sample project.

Use Node.js 20.19 or newer.

## Setup

```bash
npm install
cp .env.example .env
```

Set `MONGODB_URI` to a complete MongoDB URI (for example `mongodb://127.0.0.1:27017/pulsework` or the full Atlas URI including its cluster host) and set `JWT_SECRET` to a random secret with at least 32 characters. `MONGODB_USERNAME` and `MONGODB_PASSWORD` are informational; credentials for Atlas must be included in the full URI. `HOST` defaults to `0.0.0.0` for deployment; set it to `127.0.0.1` for local-only access. `CORS_ORIGINS` defaults to `http://localhost:5173`. Cloudinary variables are only needed for the retained upload endpoints.

Set `GEMINI_API_KEY` to a Google AI Studio API key to enable Gemini responses for natural-language terminal and wellness queries. `GEMINI_MODEL` is optional and defaults to `gemini-2.5-flash`. Keep the key in the backend `.env`; it is never sent to the frontend. Requests include only anonymous wellbeing metrics (not employee names, IDs, roles, or free-text profile details). Without a key, these AI queries return a configuration error; `help` and `scan` remain available locally.

## Document Q&A (RAG)

The authenticated document workflow accepts PDF files up to 5 MB, stores them as authenticated Cloudinary assets, extracts and chunks their text, and lets Pinecone's integrated `llama-text-embed-v2` model create embeddings. Document Q&A sends the retrieved excerpts to OpenRouter's `openrouter/free` router to generate answers. Free-model availability and rate limits are controlled by OpenRouter. Documents and searches are scoped to the authenticated user's tenant. New accounts get a private tenant; admins can assign the same tenant ID to authorized accounts from User management or with `PATCH /api/admin/users/:id/tenant`.

Set `PINECONE_API_KEY`, `PINECONE_INDEX`, `PINECONE_TEXT_FIELD`, `PINECONE_EMBEDDING_MODEL`, `PINECONE_EMBEDDING_DIMENSION`, and `OPENROUTER_API_KEY` in `PulseWork-Ai-Backend/.env` and in the backend host's environment settings. The default field/model/dimension (`embed`, `llama-text-embed-v2`, `768`) must match the Pinecone integrated-embedding index. The default answer model is `openrouter/free`; override it with `OPENROUTER_MODEL` if needed. No Gemini key is needed for document uploads or Q&A; Gemini remains separately used by the terminal/wellness AI features. The retrieved document excerpts are sent to OpenRouter to generate answers.

Create a matching Pinecone index once with:

```bash
npm run pinecone:create-index
```

The command is idempotent and verifies that an existing index has the configured integrated-embedding field and model. The `.env.example` file contains placeholders only; never commit `.env`.

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/files/upload` | Upload and index a PDF (`multipart/form-data`, field `file`) |
| GET | `/api/files` | List indexed PDFs in the authenticated tenant |
| DELETE | `/api/files/:id` | Delete a PDF and its Pinecone vectors |
| POST | `/api/document-qa/ask` | Ask a question (`{"question":"...","documentId":"optional"}`) |

All routes require `Authorization: Bearer <token>`. Document questions are limited to 20 per user per 15 minutes. Public registration cannot choose a tenant; administrators assign a shared tenant only to accounts they authorize.

For Postman, choose **Bearer Token** authorization for each request. Upload with **Body → form-data**, using a `file` field with type **File**; ask with **Body → raw → JSON**, for example `{"question":"What are the key points?","documentId":"optional-document-id"}`.

## Deployment

For Vercel, set `VITE_API_URL` to the Render service URL ending in `/api` (for example, `https://your-service.onrender.com/api`) and redeploy the frontend. For Render, set `CORS_ORIGINS` to the frontend's origin without a path (for example, `https://your-app.vercel.app`). Separate multiple allowed origins with commas. These values must be configured in each host's environment settings; local `.env` files are not deployed automatically.

## Run

```bash
npm run dev
npm run db:seed
npm test
```

The API listens on `http://localhost:5000`. Create an account in the frontend before opening the protected dashboard. `npm run db:seed` inserts four clearly fictional demo profiles and activity records; it only inserts missing demo records and does not overwrite existing profiles. Configure `.env` first.

## Logging and real-time connections

HTTP requests and errors are recorded with Winston in the `logs/` directory. Log files rotate daily and are retained for 14 days (combined logs) and 30 days (errors). Logs include request method, path, status, and duration; request bodies, headers, and query values are not logged.

The server also provides Socket.IO on the same host and port. Clients must connect with a valid, non-revoked JWT using the Socket.IO `auth` payload (for example, `{ auth: { token } }`). Socket connections use the configured `CORS_ORIGINS` allowlist. The authenticated identity is available to backend event handlers as `socket.data.user`; no application socket events are enabled yet.

`npm test` runs the existing Node.js test suite and the Jest logging/socket authentication tests. Run only the Jest tests with `npm run test:jest`.

## Wellness API

All wellness endpoints require `Authorization: Bearer <token>`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/wellness/dashboard` | Team health metrics, profiles, and recent activity |
| GET | `/api/wellness/employees/:id` | A profile by MongoDB ID or demo slug |
| POST | `/api/wellness/query` | Summarize current telemetry for a question |

Example:

```bash
curl http://localhost:5000/api/wellness/dashboard \
  -H "Authorization: Bearer YOUR_TOKEN"
```

Natural-language terminal and wellness questions are answered by Gemini using anonymized team metrics. Each query writes a timestamped, prompt-free activity event to MongoDB; prompt text itself is not stored. Wellbeing/risk indicators are not medical diagnoses or performance ratings. The `help` and `scan` terminal commands run locally.

## Authorization & Roles (RBAC)

PulseWork AI enforces role-based access control across three roles: `user`, `manager`, and `admin`.

| Activity | `user` | `manager` | `admin` |
|---|---|---|---|
| Profile, name & password updates (`GET /api/auth/me`, `PATCH /api/auth/profile`, `PATCH /api/auth/password`) | Own account | Own account | Own account |
| Personal wellbeing pulse check-ins (`GET /api/wellness/checkins/me`, `POST /api/wellness/checkins`) | Own check-ins | Own check-ins | Own check-ins |
| View & complete own assigned tasks (`GET/PATCH /api/tasks`) | Yes (`done` only) | Yes (all fields) | Yes (all fields) |
| Create, assign, edit details, or delete tasks (`POST/PATCH/DELETE /api/tasks`) | No (`403`) | Yes | Yes |
| Upload, view, download, delete own files (`/api/uploads`) | Own files | All team files | All team files |
| Terminal `help` / `?` (`POST /api/terminal`) | Yes | Yes | Yes |
| Terminal `scan`, `status`, AI queries & wellness telemetry (`/api/wellness/*`, `/api/employees` GET) | No (`403`) | Yes | Yes |
| Create, update, delete employee records (`POST/PATCH/DELETE /api/employees`) | No (`403`) | No (`403`) | Yes |
| Manage user accounts, roles, deletions & audit logs (`/api/admin/users`, `/api/admin/audit`) | No (`403`) | No (`403`) | Yes |

## Authentication and health

- `POST /api/auth/register` creates a `user` account and returns a JWT.
- `POST /api/auth/login` authenticates and returns a JWT containing the account ID and role.
- Send authenticated requests as `Authorization: Bearer <token>`.
- JWT-protected routes reject missing or invalid tokens with `401`.
- Unauthorized role access is rejected with `403`.
- New registrations cannot choose a privileged role; assign `manager` or `admin` roles through `PATCH /api/admin/users/:id/role` with an admin JWT (or `npm run user:set-role -- <email> <user|manager|admin>`).
- Role changes take effect after the account signs in again.
- `POST /api/auth/logout` revokes the current JWT. Revoked JWT identifiers are stored as SHA-256 hashes and expire automatically.
- Reusing a logged-out token is rejected with `401`.
- `GET /api/health` checks that the API is responding.
- `GET /api/health/dependencies` reports MongoDB and optional Cloudinary connectivity.
- `PATCH /api/admin/users/:id/tenant` assigns a tenant to an account; administrators can group authorized users by assigning the same tenant ID.

The sample repository's task, employee administration, and upload endpoints remain available in their original route folders.

## Folder layout

```text
config/       CORS, database, Cloudinary, and Helmet configuration
controllers/  API request handlers
middleware/   authentication, validation, upload, and error handling
model/        MongoDB schemas
routes/       API route definitions
validators/   Zod request schemas
scripts/      database utilities and demo data seeding
test/         Node test runner tests
```

Never commit `.env`; it is excluded by the repository `.gitignore`.
