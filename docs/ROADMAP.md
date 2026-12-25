# EasySign development roadmap

## Product goal

Provide small businesses with a reliable way to prepare, send, sign and retrieve agreements. Initial users are HR teams, agencies and small businesses.

## Milestone 1 — Local draft workspace

Implemented:
- Workspace overview and document library
- PDF upload with size and file header validation
- Draft title, signer and CC configuration
- Local persistence and PDF preview
- Draft search and editing

Acceptance: A user can save a sample PDF draft, reopen it after restarting the server, update recipients and find it by title.

## Milestone 2 — Accounts and organization boundary

- Add managed authentication and session management.
- Introduce organizations, memberships and admin/sender roles.
- Move metadata to PostgreSQL and PDF files to private object storage.
- Enforce organization access on every document operation.
- Add upload scanning and file limits, signed download URLs and rate limits.

Acceptance: A member can only access documents belonging to their organization. Anonymous users cannot access draft APIs.

## Milestone 3 — Field preparation and sending

- Render PDF pages and place signature, initials, text, date and checkbox fields.
- Store field positions in normalized page coordinates and assign each to a signer.
- Support required fields, drafts and recipient order.
- Create immutable document versions on send.
- Issue short lived, revocable signer links and queue email delivery.

Acceptance: A sender can prepare a multi signer request and each signer receives only their assigned fields.

## Milestone 4 — Signing and evidence

- Add consent, signature capture and required field validation.
- Enforce signing order and token expiry on the server.
- Finalize the PDF using a server side PDF library.
- Record document hashes, timestamps and append only audit events.
- Deliver completed copies and audit evidence.
- Make finalization and notification jobs idempotent and retryable.

Acceptance: All required signers can finish a request; the completed PDF contains their fields and evidence can be retrieved. Replayed links cannot alter a completed request.

## Milestone 5 — Professional workflows

- Reusable templates and recipient roles
- Reminders, expiration, revoke and decline
- Document status filters and activity history
- Branding and email verification for sensitive requests
- Billing, usage limits and account management

Acceptance: A sender can generate requests from templates and manage outstanding requests without manual intervention.

## Milestone 6 — Business and enterprise

- Bulk send and reusable public links
- Teams and custom permissions
- SSO, identity verification and retention policies
- Public API, webhooks and embedded signing
- CRM integrations and optional AI field suggestions

## Production architecture

Start with a modular Next.js application. Use PostgreSQL for transactional metadata, private object storage for files, and a managed queue or Redis workers for email, PDF processing and reminders. Extract a NestJS API or worker service when deployment and scaling needs justify it. Use managed identity, centralized logging and error monitoring.

## Release gates

Before inviting real customers, complete tenant isolation and authorization reviews, secure token handling, upload scanning, document integrity checks, backup and restore procedures, operational monitoring, and review of applicable e-signature requirements for target jurisdictions. Qualified electronic signatures require appropriate trust services. The local prototype is not a production signing system.

## Account milestone update

Account registration, session cookies, organization membership, role checks and workspace switching are implemented for local development. Document queries are scoped to the active workspace. Existing unassigned drafts require the explicit assignment command in the README.

Next: PDF signing field placement and immutable send requests. Email verification, password recovery and production security review remain release gates.
