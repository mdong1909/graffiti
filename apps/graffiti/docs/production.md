# Production

Where graffiti runs, what is set up, and how to look at it without changing anything. When something is broken, see [recovery.md](recovery.md). The state on this page was last checked on 2026-12-24 (UTC).

## Where it runs

| What          | Value                                                                           |
| ------------- | ------------------------------------------------------------------------------- |
| URL           | https://graffiti.mdong.fyi                                                      |
| Void platform | `https://api.mdong.fyi`, self-hosted on the owner's Cloudflare account          |
| Void project  | `graffiti` (`proj_f1khe0yk4atq`), linked in `apps/graffiti/.void/project.json`  |
| Database      | Postgres on Neon, reached through Cloudflare Hyperdrive                         |
| Files         | The project's own R2 bucket                                                     |
| Cache         | KV, for site settings only, so losing it loses nothing                          |
| Jobs          | One Workflow, `workflows/run-job.ts`, runs every background job                 |
| Images        | The Cloudflare Images binding                                                   |
| Browser Run   | The Cloudflare browser binding (`BROWSER`), which reads PDFs that came by email |
| Email         | The platform's shared sender                                                    |

Every merge to `main` deploys straight away, with its pending migrations; the checks run only on pull requests. The [root README](../../../README.md#deployment) describes that job and how to renew its deploy token. The current token expires on 2027-03-24, and deploys fail from then until it is renewed.

### Schedules

Times are in UTC. Each file in `crons/` starts one job.

| Cron                           | When             | What it does                                               |
| ------------------------------ | ---------------- | ---------------------------------------------------------- |
| `seal-document-sweep`          | Every 15 minutes | Seals finished documents whose sealing didn't complete     |
| `send-signing-reminders-sweep` | Every 15 minutes | Sends signing reminders that are due                       |
| `expire-recipients-sweep`      | Every 15 minutes | Expires recipients who are past their deadline             |
| `cleanup-rate-limits`          | Every 15 minutes | Deletes old rate limit rows                                |
| `empty-files-trash`            | 09:23 daily      | Permanently deletes files after 30 days in the trash       |
| `read-unread-pdfs`             | 10:11 daily      | Reads the week's PDFs that nobody's browser read           |
| `delete-feedback-files`        | 09:41 daily      | Permanently deletes files sent with feedback after 90 days |

## Secrets

`env.ts` describes every key. Void never shows a secret's value again, so keep a copy of each one you set in a password manager.

| Secret                     | Set | If it is lost or changed                                                                                                                     |
| -------------------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_URL`                  | Yes | Links in emails and PDFs, and passkeys, use this address                                                                                     |
| `BETTER_AUTH_SECRET`       | Yes | Everyone is signed out, and authenticator app codes and their backup codes stop working                                                      |
| `ENCRYPTION_KEY`           | Yes | Email codes already sent stop working, and so do stored remote signing (CSC) tokens. **Every stored tender bid becomes unreadable for good** |
| `ENCRYPTION_SECONDARY_KEY` | Yes | File links handed out in the last 5 minutes stop working                                                                                     |
| `SIGNING_P12_BASE64`       | No  | Documents can't be signed or sealed                                                                                                          |
| `SIGNING_PASSPHRASE`       | No  | The same                                                                                                                                     |

The database connection string isn't in this list: `void db set-url` stores it separately.

## Not set up yet

- **Signing certificate.** `/api/health` reports `"certificate":{"status":"warning"}` and no document can be sealed until it is set. [SIGNING.md](../../../SIGNING.md) has the steps.
- **Sending domain.** The shared sender reaches only addresses verified on the platform, so invites and signing requests to anyone else don't arrive. The plan allows 200 recipients a month.
- **A full test.** Sending, signing, sealing and downloading a document haven't been tried in production.
- **Neon's history window.** Nobody has recorded how far back the database can be restored ([recovery.md](recovery.md#before-you-need-it)).
- **Optional:** Google, Microsoft and OIDC sign-in, Turnstile, a timestamp authority and a custom domain. The platform has custom domains turned off.

## Looking at it

These commands only read. Run them in `apps/graffiti`, signed in to the platform (`pnpm exec void account login`).

Is it up? A database error answers 500; a missing certificate is only a warning:

```sh
curl -s https://graffiti.mdong.fyi/api/health
```

Which deployment is live, and which can be rolled back to:

```sh
pnpm exec void project status
```

Errors in the last day (`--range` goes up to `7d`):

```sh
pnpm exec void project logs --level error --range 24h
```

Failed requests, including those that never reached the app:

```sh
pnpm exec void project requests --status 5xx --range 24h
```

Applied and pending migrations:

```sh
pnpm exec void db status
```

Names of the secrets, never their values:

```sh
pnpm exec void secret list
```

Email sent this month, addresses the shared sender can reach, and sending domains:

```sh
pnpm exec void email usage
```

```sh
pnpm exec void email destinations
```

```sh
pnpm exec void email domain list
```

When the deploy token expires:

```sh
pnpm exec void project token list
```

## Files by email

`email/_default.ts` receives at `<project slug>@<the platform's mail domain>`, from any member of the estate, at the address they sign in with. Every estate's app gets such an address on the same domain, and Void brings each app only its own email. An app whose slug isn't the name people should write to can claim one, for good, with `void email alias <name>`.

`void email alias` shows the address. The app has to know it too, in `EstateGlobalSettings.filesEmail`, in lower case: until then all email is refused. No page sets it yet, so the owner does, once:

```sh
pnpm exec void db execute --remote "UPDATE \"EstateGlobalSettings\" SET \"filesEmail\" = '<address>'"
```

The estate settings then show it. Forward a PDF from a member's address, and check that it is in Files. If it is refused, look at the first `Authentication-Results` line the Worker got: it must be Cloudflare's, with `dmarc=pass`, which also needs the member's own domain to have a DMARC record.

## Changing it

Merging to `main` is the normal way to change production. These change it directly, so each one needs the owner's go-ahead:

- `void secret put <NAME>` asks for the value, which keeps it out of the shell history.
- `void db set-url` asks for a new connection string, for example after resetting the Neon password.
- `void email domain add <domain>` starts setting up a sending domain; `void email domain status <domain>` shows what is left.
- `void db execute --remote "<sql>"` runs SQL on the production database.

Never run `void db reset` or `void db seed` with a production `DATABASE_URL`: both drop every table.
