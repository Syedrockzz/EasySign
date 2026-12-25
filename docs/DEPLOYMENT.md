# Deploy EasySign from GitHub

## Render Blueprint

The included `render.yaml` creates a Docker web service with a persistent disk at `/app/.data`. The Blueprint specifies a paid compute plan and a 1 GB disk. Review the plan and current pricing before creating the service.

1. Push the deployment files and application to GitHub.
2. In Render, choose **New > Blueprint** and connect the GitHub repository.
3. Select the branch containing `render.yaml` and review the proposed resources and cost.
4. Apply the Blueprint. Render builds the Docker image and assigns an HTTPS address.
5. Open the address and create a workspace. The application uses the Render service URL for origin checks and links by default. Set `APP_ORIGIN` to the exact HTTPS origin if using a custom domain.

The application stores SQLite and PDFs on the persistent disk. Run a single instance. Back up the disk and database before upgrades; use a managed database and object storage before scaling across hosts.

## Email

Email sending is disabled in production until configured. For real invitations, set `EMAIL_TRANSPORT=resend`, `RESEND_API_KEY` and `EMAIL_FROM` in the Render environment settings. Verify the sending domain with Resend. Keep credentials in the host's secret settings. The in-process worker handles reminders while the service runs.

For a private demonstration, `EMAIL_TRANSPORT=preview` places messages in the workspace's Email outbox instead of sending email. Preview messages contain private signing links.

## Local container

```sh
docker build -t easysign .
docker run --rm -p 3000:10000 -v easysign-data:/app/.data \\
  -e APP_ORIGIN=http://localhost:3000 -e EMAIL_TRANSPORT=preview easysign
```

Open http://localhost:3000. Production cookies require HTTPS for a public deployment. Local data is kept in the named volume.

## Release considerations

The current application is a single-host prototype. Before accepting real customer documents, review authentication and authorization, document retention, backups, email verification, monitoring, and legal requirements for electronic signatures. Do not copy the local `.data` directory or environment secrets into Git.
