# EasySign

EasySign is an electronic signature SaaS project inspired by the workflow of products such as BoldSign. The first development slice provides a local workspace for preparing PDF drafts.

## Current capabilities

- Create a draft with a PDF (up to 15 MB)
- Add signer and CC recipients
- Preview the source PDF and edit draft details
- Browse and search saved drafts
- Persist drafts and source file hashes in a local SQLite database

**Development only:** This version has no account authentication or tenant isolation. Run it locally with non-sensitive sample PDFs. Signing, email delivery and completed PDF generation are not implemented yet.

## Run locally

Requirements: Node.js 22.13 or newer and npm.

~~~sh
npm ci
npm run dev
~~~

Open http://localhost:3000. Local data is stored in .data/easysign.sqlite and excluded from Git. To reset local data, stop the server and remove the .data directory; this permanently removes local drafts.

For a production build:

~~~sh
npm run build
npm start
~~~

## Structure

- app/ — Next.js pages and HTTP route handlers
- components/ — workspace, draft forms and document preview
- lib/ — data access, validation and shared types
- docs/ROADMAP.md — milestones and acceptance criteria

The first slice uses Next.js route handlers and SQLite to keep local setup simple. The data access layer is the migration point for PostgreSQL and object storage. See the roadmap for production architecture and release gates.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/documents | List local drafts |
| POST | /api/documents | Create draft using multipart file, title and recipients JSON |
| GET | /api/documents/:id | Retrieve draft metadata |
| PATCH | /api/documents/:id | Update title and recipients |
| GET | /api/documents/:id/file | Preview source PDF |

These endpoints are local development endpoints and must not be exposed publicly before authentication and authorization are implemented.

## Contributing

Keep secrets, real documents and local database files out of Git. Add features in small milestones described in the roadmap.
