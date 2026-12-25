# EasySign

EasySign is an electronic signature SaaS project. It supports PDF signing, templates, workspaces and self signing.

## Run locally

Requirements: Node.js 22.13 or newer and npm.

~~~sh
npm ci
npm run dev
~~~

Open http://localhost:3000 and choose **Create account**. Enter your name, email, a password of at least 12 characters and an organization name. Sign in with the same credentials later.

## Available features

- Accounts, workspace membership and roles
- PDF upload, preview, signing fields and templates
- Signature requests, signer links, reminders and completion notifications
- Self signing for visitors and workspace members
- Completed PDFs, signing activity and email outbox

## Existing local drafts

Drafts created before accounts were added remain in the local database without a workspace. They are hidden until an administrator explicitly assigns them. After creating your account, open **Organization** and copy the workspace ID. Stop the development server, then run:

~~~sh
npm run assign:legacy -- your-email@example.com YOUR_WORKSPACE_ID
npm run dev
~~~

This assigns all unassigned local drafts to that workspace. Check the email and workspace ID before running it. Back up .data first if it contains important files.

## Development notes

Data is stored in .data/easysign.sqlite and excluded from Git. Sessions use HTTP-only cookies and random tokens stored as hashes. Passwords are hashed with scrypt. For HTTPS deployment, set APP_ORIGIN to the exact public origin, for example https://sign.example.com.

Email ownership verification, password recovery, MFA, backups and a security review are still needed before inviting real customers.

## Structure

- app/ — pages and route handlers
- components/ — workspace and account screens
- lib/ — database, authentication and document access
- scripts/assign-legacy.mjs — explicit local draft assignment
- docs/ROADMAP.md — development milestones

## Sending signatures by email

Choose **Send for signature** after placing fields. Local development uses the Email outbox preview by default. Configure Resend for real invitations, reminders and completion notifications. See [Email delivery setup](docs/EMAIL-DELIVERY.md) and [.env.example](.env.example).

## Deployment

A Docker image and Render Blueprint are provided for Render Free with Neon PostgreSQL. See [Deployment guide](docs/DEPLOYMENT.md) for setup and email configuration.
