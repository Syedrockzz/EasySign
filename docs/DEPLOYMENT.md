# Deploy EasySign on free hosting

This setup uses a Render Free web service and a Neon Free PostgreSQL database. Check the plan limits in each dashboard before creating resources. Render Free services can sleep and take time to start. Database storage and usage are subject to Neon limits.

## 1. Create the database

1. Open [Neon](https://console.neon.tech/) and create a project on the Free plan.
2. In the connection details, select the pooled connection string if available. Copy the PostgreSQL URL including `sslmode=require`. Keep it private.

## 2. Create the web service

1. Open [Render Blueprints](https://dashboard.render.com/blueprints) and connect the EasySign GitHub repository.
2. Select the branch containing `render.yaml`. Review the proposed web service and confirm its plan is **Free**.
3. Enter the Neon connection URL for `DATABASE_URL` in Render's environment settings when prompted. Apply the Blueprint.
4. Wait for the build and open the HTTPS address Render assigns. Create an account and workspace. The database schema is initialized on first connection.

The Blueprint generates `DELIVERY_CRON_SECRET`. Render's service URL is used for signing links by default. If you use a custom domain, set `APP_ORIGIN` to its exact HTTPS origin.

## 3. Enable scheduled delivery

The GitHub Actions workflow processes queued emails and reminders once per hour. GitHub may delay scheduled runs. In the repository's **Settings → Secrets and variables → Actions**, add these repository secrets:

- `EASYSIGN_WORKER_URL`: the Render HTTPS service address.
- `EASYSIGN_CRON_SECRET`: the value of `DELIVERY_CRON_SECRET` from the Render service's environment settings.

Use **Actions → Process EasySign delivery queue → Run workflow** to trigger it manually after setup. Until configured, the workflow skips delivery. A sleeping service may take time to wake. Do not put secrets in the repository.

## Email

The Blueprint starts with `EMAIL_TRANSPORT=preview`. Invitations appear in the workspace's Email outbox; no external email is sent. For real messages, verify a sending domain with Resend and set `EMAIL_TRANSPORT=resend`, `RESEND_API_KEY` and `EMAIL_FROM` in Render's environment settings. Signing links are private.

## Data and limitations

A new Neon database starts empty. Local accounts, PDFs and documents are not copied to it. PostgreSQL stores document bytes along with application data; monitor database size and backups. Review access controls, retention, email verification and legal requirements before using real customer documents.

## Local container

```sh
docker build -t easysign .
docker run --rm -p 3000:10000 -v easysign-data:/app/.data \
  -e APP_ORIGIN=http://localhost:3000 -e EMAIL_TRANSPORT=preview easysign
```

Open http://localhost:3000. Local containers use SQLite unless `DATABASE_URL` is set.
