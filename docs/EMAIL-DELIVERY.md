# Email delivery

## Local preview

Run `npm run dev`. Development defaults to preview mode when no Resend key is configured. Choose **Send for signature** in the signing editor. Open **Email outbox** to view the invitation and open the signing page. No external email is sent in preview mode.

For a different local port, set `APP_ORIGIN` to the origin shown in the browser. Signing links use this origin. Preview messages and links are stored in the local database and are visible to members of the workspace.

## Real email

1. Create a Resend account and verify your sending domain.
2. Copy `.env.example` to `.env.local`.
3. Set `EMAIL_TRANSPORT=resend`, `RESEND_API_KEY` to a sending key, `EMAIL_FROM` to an address on the verified domain, and `APP_ORIGIN` to the public HTTPS origin of EasySign.
4. Restart the server. Send a request to an address you control.

Keep the key in the environment file or a deployment secret store. Never commit it. A localhost link is only reachable on the same computer. External signers need a publicly reachable origin.

## Delivery behavior

- Sending creates a private link for each signer and queues invitations.
- Choose automatic reminders (off, daily, every 3 or 7 days) before sending. Pending signers can also receive a manual reminder.
- Completion sends a notification to the sender and CC recipients. The sender's notification links to the document in the workspace.
- The document shows queued, accepted, failed or preview status. Accepted means the provider accepted the message; inbox delivery and bounces are not tracked yet.
- Failed sends retry with backoff up to five attempts. Retry exhausted messages from Email outbox.
- The local server runs the durable queue worker every 30 seconds. Keep the server running for automatic reminders. For a deployment without persistent processes, set `DELIVERY_WORKER=off` and schedule a POST to `/api/internal/delivery` with `Authorization: Bearer <DELIVERY_CRON_SECRET>` at least once per minute. Use a secret of 32 or more characters. The scheduler and app must share the same persistent database.

SQLite and the local PDF store are for a single host. A production deployment needs durable shared storage and a managed worker, monitoring, retention controls, sender verification and a security review. The outbox contains private signing links; protect and back up the database accordingly.
