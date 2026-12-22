---
title: Self-Hosting
description: Deploy and manage your own Documenso instance for complete control over your data, compliance, and customization.
---

# Self-Hosting

Deploy and manage your own Documenso instance for complete control over your data, compliance, and customization.

## Getting Started

- [Requirements](/docs/self-hosting/getting-started/requirements): System requirements and prerequisites.
- [Quick Start](/docs/self-hosting/getting-started/quick-start): Get running with Docker in 5 minutes.

::: danger
**You must generate a signing certificate.** Documenso does not ship with one. Without a
certificate, the application starts normally but document signing will fail.

Please see all the [requirements](/docs/self-hosting/getting-started/requirements) before proceeding.
:::

::: warning
**You are responsible for your own network security.** Documenso applies best-effort, non-exhaustive
checks to outbound requests such as webhooks, but these are not a complete SSRF mitigation and they
fail open. A self-hosted instance can reach internal addresses on your network. Restricting outbound
traffic, egress filtering, and blocking access to internal services and cloud metadata endpoints is
your responsibility through your firewall and network configuration.
:::

---

## Deployment Options

Choose a deployment method based on your needs:

- [Docker](/docs/self-hosting/deployment/docker): Single container with external database.
- [Docker Compose](/docs/self-hosting/deployment/docker-compose): Production-ready setup with all dependencies.
- [Railway](/docs/self-hosting/deployment/railway): One-click deployment on managed infrastructure.
- [Kubernetes](/docs/self-hosting/deployment/kubernetes): High availability for enterprise deployments.

---

## Configuration

- [Environment Variables](/docs/self-hosting/configuration/environment): Complete reference of all configuration options.
- [Database](/docs/self-hosting/configuration/database): PostgreSQL setup and connection.
- [Email](/docs/self-hosting/configuration/email): SMTP configuration for notifications.
- [Storage](/docs/self-hosting/configuration/storage): S3-compatible file storage setup.
- [Signing Certificate](/docs/self-hosting/configuration/signing-certificate/): Digital signature certificate for documents.

---

## Maintenance

- [Upgrades](/docs/self-hosting/maintenance/upgrades): Upgrade to new versions safely.
- [Backups](/docs/self-hosting/maintenance/backups): Backup strategies for your data.
- [Troubleshooting](/docs/self-hosting/maintenance/troubleshooting): Common issues and solutions.

---

## Quick Start

Get Documenso running locally in under 5 minutes:

```bash
git clone https://github.com/documenso/documenso.git
cd documenso
cp .env.example .env
docker compose -f docker/development/compose.yml up -d
```

Open [http://localhost:3000](http://localhost:3000) to access your instance.

See the [Quick Start guide](/docs/self-hosting/getting-started/quick-start) for detailed instructions and next steps.

---

## Looking for Something Else?

- [User Guide](/docs/users/): Learn how to use Documenso for document signing.
- [Developer Guide](/docs/developers/): Integrate Documenso into your applications using the API.
