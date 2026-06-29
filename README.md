# Local-First Collaborative Document Editor

This is a Next.js 16, React, TypeScript, Tailwind CSS, and MongoDB assessment project for a local-first collaborative document editor with offline synchronization, deterministic conflict handling, role-based authorization, version history, and AI-assisted document tools.

## What Works

- Opens from IndexedDB first, so the editor remains usable without a network.
- Saves every keystroke locally and queues sync operations in an IndexedDB outbox.
- Flushes queued edits in the background when the browser comes back online.
- Merges divergent edits with a deterministic three-way merge that preserves both conflicting versions.
- Supports Owner, Editor, and Viewer roles. Viewers can read but cannot push state updates.
- Captures named version snapshots and restores old versions through the same sync pipeline.
- Validates sync and version payloads with Zod, caps batch sizes, and rejects oversized request bodies.
- Persists to MongoDB when `MONGODB_URI` is configured, with an in-memory fallback for local review.
- Includes local AI add-ons for summary, action extraction, and clarity cleanup.

## Run Locally

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:3000`.

MongoDB is optional for a quick demo because the server falls back to memory. To use MongoDB, start a local MongoDB instance and set:

```bash
MONGODB_URI="mongodb://127.0.0.1:27017"
MONGODB_DB="local_first_editor"
AUTH_SECRET="replace-with-a-long-random-secret"
```

## Test

```bash
npm test
```

The tests cover deterministic conflict convergence, payload validation, viewer write rejection, and safe version restore operation generation.

## Assessment Notes

The browser treats IndexedDB as the primary source of truth. Remote synchronization is eventually consistent and never blocks typing. Sync operations carry base content, current content, Lamport-ish ordering metadata, tenant scope, actor identity, and role metadata. The server rehydrates trusted actor fields from the signed session before applying any operation.

The merge algorithm avoids destructive last-writer-wins behavior. If either side is unchanged from the base, the changed side wins. If both sides changed, both versions are preserved in a stable conflict block ordered by content hash, guaranteeing that clients converge to the same document state.

For production, add rate limiting at the edge, MongoDB indexes on `tenantId`, `documentId`, and `createdAt`, periodic operation log compaction into snapshots, hard CDN or proxy body limits, and a real Auth.js/JWT identity provider. Tenant isolation is implemented in code through scoped queries; for stricter defense in depth, use separate databases per tenant or MongoDB collection validators plus query middleware.

## Deployment

The app is Vercel-ready. Configure these environment variables in the deployment platform:

- `MONGODB_URI`
- `MONGODB_DB`
- `AUTH_SECRET`

The included GitHub Actions workflow runs tests and a production build on pull requests and pushes to `main`.

## Footer Profiles

Update the footer in `src/components/collaborative-editor.tsx` with your real name, GitHub profile, and LinkedIn profile before submission.
