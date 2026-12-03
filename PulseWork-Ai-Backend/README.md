# PulseWork AI — Backend

Express and MongoDB API for the PulseWork AI team wellbeing command center. The repository follows the `PulseWork-Ai-Backend` structure from the sample project.

Use Node.js 20.19 or newer.

## Setup

```bash
npm install
cp .env.example .env
```

Set `MONGODB_URI` to a complete MongoDB URI (for example `mongodb://127.0.0.1:27017/pulsework` or the full Atlas URI including its cluster host) and set `JWT_SECRET` to a random secret with at least 32 characters. `MONGODB_USERNAME` and `MONGODB_PASSWORD` are informational; credentials for Atlas must be included in the full URI. `HOST` defaults to `0.0.0.0` for deployment; set it to `127.0.0.1` for local-only access. `CORS_ORIGINS` defaults to `http://localhost:5173`. Cloudinary variables are only needed for the retained upload endpoints.

## Run

```bash
npm run dev
npm run db:seed
npm test
```

The API listens on `http://localhost:5000`. Create an account in the frontend before opening the protected dashboard. `npm run db:seed` inserts four clearly fictional demo profiles and activity records; it only inserts missing demo records and does not overwrite existing profiles. Configure `.env` first.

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

The terminal uses a small local rules-based summarizer over stored telemetry; it does not call an external AI service. Each query writes a timestamped, prompt-free activity event to MongoDB; prompt text itself is not stored. Wellbeing/risk indicators are not medical diagnoses or performance ratings.

## Authentication and health

- `POST /api/auth/register` creates an account and returns a JWT.
- `POST /api/auth/login` authenticates and returns a JWT.
- `GET /api/health` checks that the API is responding.
- `GET /api/health/dependencies` reports MongoDB and optional Cloudinary connectivity.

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
