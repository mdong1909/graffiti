---
date: 2026-12-27
title: Run every estate as its own app, with one admin app over them
status: research only. Nothing here is built, and nothing should be until the owner says so
---

## Goal

Run Graffiti for several estates from this one repo. Each estate gets its own Void app, with its own database, files and secrets, and one admin app watches over them and helps support them.

This covers the technical side only. The business side is kept outside the repo, which is public: don't add customers, prices or sales plans here.

## Owner decisions

Settled with the owner on 2026-12-27:

1. Every estate is a separate Void app on the same Void platform, from one repo, with its own resources and database.
2. There is an admin app that tracks what happens in the estates' apps, combines their data and helps support them, including by seeing the app as one of its users.
3. No database changes for now. Graffiti stays on Postgres.

Everything else here is a recommendation.

## Every estate is its own app

An installation already serves one estate ([`0018`](0018_estate-app-architecture.md)), so the app itself needs no tenant code.

```
                       one repo, main
                             │
       ┌─────────────────────┼─────────────────────┐
       ▼                     ▼                     ▼
  harbour-view          palm-court               admin
  app, Postgres,        app, Postgres,        app, Postgres
  files, secrets        files, secrets             │
       ▲                     ▲                     │
       └─────────────────────┴──── callApp() ──────┘
```

| Piece              | For each estate                                                          |
| ------------------ | ------------------------------------------------------------------------ |
| App                | A Void project                                                           |
| Files, cache, jobs | Made by Void on the first deploy                                         |
| Database           | A Neon project of its own, so restoring one estate never rewinds another |
| Secrets            | Its own `APP_URL`, encryption keys and signing certificate               |
| Accounts           | Its own. Someone who works at two estates has two accounts               |

**Why not one shared app?** An estate's records can't leak to another through a missed check, one can be restored, exported or deleted alone, and a fault in one stays there. The price is more to run: every migration, secret and deploy happens once per estate.

### Rules

- **No code per estate.** What differs is a setting or a secret, never a branch or a check for one estate's name.
- **Migrations work with the version before.** Estates upgrade minutes apart and one can fail. Remove a column only in a later release than the code that stopped using it.
- **`estateId` stays on every record.** It keeps the way open to several estates sharing a database.

### Deploying

One merge to `main` upgrades every estate. A list in the repo holds each estate's slug, address and whether it is on hold, and no secrets. The list would name customers, so the repo has to be private before the first real one is added.

1. The test estate deploys, and has to answer at `/api/health`.
2. Then every other estate deploys in parallel, each applying its own migrations. One failure doesn't stop the rest (`fail-fast: false`).
3. A failed estate normally stays on its old version, and only its job is run again, from the newest run: an older one would deploy older code.

**Deploy tokens don't scale by hand.** Each covers one project and lasts at most 90 days. Void can use GitHub's own short-lived sign-in instead (`void github connect --executor github_actions`), if our platform has that integration.

### Adding an estate

Creating resources and setting secrets needs the owner's go-ahead each time.

1. Create the Neon project and the Void project.
2. Connect them with `void db set-url`. Its docs show no `--project` option, so run it from a separate clone linked to the new project, or it could repoint another estate's database.
3. Make new secrets, save them in a password manager, and send them with `void secret sync <file> --project <slug>`. **Losing `ENCRYPTION_KEY` makes stored tender bids unreadable for good.**
4. Save a deploy token, add the estate to the list and merge.
5. Create the estate and its first admin at `/setup`, then delete `SETUP_KEY`.
6. Set up its email. All estates receive on the platform's one mail domain, each at `<its name>@<domain>` (owner, 2026-12-29): name the project after the estate, or run `void email alias <name>`, then save the address in `EstateGlobalSettings.filesEmail`. By hand for now; the admin sets it when onboarding the estate (owner, 2026-12-31). A custom domain can't be shared, since Void gives each to one project. The shared sender only reaches verified addresses.
7. Send, sign and seal one document.

Removing an estate needs a full export first. Deleting a Void project deletes its files, and nothing backs them up today.

## Limits

**About 95 estates fit on one Cloudflare account.** Each needs a Hyperdrive connection to its database, and a paid account gets 100. The platform, admin app and test estate use three, and a few should stay spare.

| Limit                             | Allowed | Each estate uses | What to do                                       |
| --------------------------------- | ------: | ---------------: | ------------------------------------------------ |
| Void projects, `standard` plan    |      20 |                1 | Move the account to the `custom` plan            |
| **Hyperdrive connections**        | **100** |            **1** | **Ask Cloudflare whether it raises this, early** |
| Neon projects, Launch plan        |     100 |                1 | Move to Scale, which has 1,000                   |
| GitHub matrix jobs in one run     |     256 |                1 | Split the deploy into several runs               |
| Workers on the Cloudflare account |     500 |  1, for its jobs | Ask Cloudflare for more                          |

If Cloudflare won't raise it, the choices are:

- **D1 instead of Postgres**, below.
- **A second Cloudflare account and Void platform.** `callApp()` works within one platform, so the admin app would need another way to reach those estates.
- **Several estates in one database**, kept apart by `estateId`. Sign-in, permissions and jobs would need work, and it gives up decision 1.

## Keeping databases asleep

Neon charges for the time a database is awake, and it sleeps after 5 idle minutes. **Today it probably never sleeps**, because one job runs every 5 minutes.

| Job                            | Runs every | If it ran hourly                                                        |
| ------------------------------ | ---------- | ----------------------------------------------------------------------- |
| `follow-contracts-and-tenders` | 5 min      | A tender's issue closes up to an hour late. Late bids are still refused |
| `send-signing-reminders-sweep` | 15 min     | A reminder is up to an hour late                                        |
| `expire-recipients-sweep`      | 15 min     | The sender hears up to an hour late. The page already shows it expired  |
| `seal-document-sweep`          | 15 min     | A failed seal waits up to an hour longer. Others seal straight away     |
| `cleanup-rate-limits`          | 15 min     | Nothing anyone sees. Daily would do                                     |

- **Run the first four hourly, in the same minute, and the cleanup daily.** Jobs would then keep a database awake about 5 minutes an hour instead of always.
- **Check in the Neon console that it really sleeps.** Hyperdrive keeps connections open, and neither company's docs say whether that keeps a database awake.
- Don't put several estates in one Neon project to save compute. Restoring one would rewind the others, and each would still need its own Hyperdrive connection.
- KV could hold when the next job is due, so a job wakes the database only when needed. After the change above it would save little, and KV can be a minute or more out of date.

## D1 or Postgres

|                           | D1                                | Postgres on Neon                |
| ------------------------- | --------------------------------- | ------------------------------- |
| Cost when idle            | None                              | None asleep, but jobs wake it   |
| Number of estates         | Up to 1,000,000 databases         | About 95, see above             |
| Adding an estate          | Void creates it on deploy         | Created in Neon, then connected |
| Going back in time        | 30 days                           | 7 days on Launch, 30 on Scale   |
| Two people acting at once | Fixed batches, no row locks       | Transactions and row locks      |
| Size                      | 10 GB each, which can't be raised | Much larger                     |
| Work needed               | A rewrite of much of the server   | None                            |

By a search of the code on 2026-12-27, about 93 places use transactions and about 44 lock rows, among them signing and sealed bids. **Stay on Postgres unless the Hyperdrive limit can't be raised**, and if it is to be D1, move before real estates join.

## The admin app

A Void project of its own, using the shared `packages/`. It reaches each estate only through `callApp()`: the estate lists the admin app in `callers`, and each route that takes its calls says so with `allowApps`. It never holds an estate's database password.

| Job              | How                                                                                                    | What exists now                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| Track health     | Version, last deploy, failed jobs, email and certificate for each estate                               | `/api/health` covers the database and certificate                    |
| Track activity   | Copies new rows of each estate's event log                                                             | The `Event` table, which nothing can edit. Not every action is in it |
| Combine data     | Stores totals each night: people, documents signed, open issues, tenders, storage                      | Nothing                                                              |
| Find files       | Keeps a list of names, categories and vendors. A PDF stays with its estate and is streamed when opened | Nothing                                                              |
| Support          | Resends an invite, runs a failed job again, switches an account off, changes a setting                 | Some of these in the app, with no route for the admin app            |
| See it as a user | Opens an estate's app as one of its people                                                             | Switched off in `auth.ts`                                            |

- **Collect hourly, just after the jobs**, when the databases are already awake. An estate can report something urgent itself, as it happens.
- **One estate failing must not stop the rest.** Each is collected by its own job, and the page says how old its numbers are.
- **Vendors are matched across estates by UEN.** Each estate has its own ids and names, and some vendors have no UEN.
- **Tender prices can't be compared yet.** A bid is an encrypted PDF, and nothing records its price or who won.
- **Every new estate needs the admin app deployed again**, because Void reads the list of apps it may call when it builds.

### Writing to an estate

It can write as well as read, within these rules:

1. **Named actions only**, such as "resend this invite". Never SQL, and never a general "edit this row".
2. **The same server functions as the app**, so its checks still apply.
3. **Recorded in the estate's own event log**, with who did it and why, where the estate can see it.

### Seeing the app as a user

- View only by default, enforced on the server.
- Ends after 30 minutes, and every page shows a banner.
- Needs a reason, and is recorded in the estate's log.
- Changing something takes a second, recorded step.
- **Never allowed:** signing, voting, commenting, changing a password, passkey or two-factor setting, or opening a bid before its tender closes.

The session table already has `impersonatedBy`, but nothing acts on it. Better Auth's own endpoint for this stays off, because it has none of these limits.

### Keeping it safe

A break-in here reaches every estate.

- It sits behind Cloudflare Access with two-factor sign-in. That also lets Void tell the estate which person is acting, not only which app.
- Calls from a scheduled job carry no person, so the routes they use return totals and events, and change nothing.
- What we may see of an estate is agreed with it first. Figures drawn from other estates are shown only anonymously.
- Sealed bids stay sealed: any read still goes through `is-closed.server.ts`.

## Steps, if it goes ahead

1. **Prove two estates.** Make the jobs hourly, add a second test estate by hand and write down every step. Check the GitHub sign-in for deploys, and ask Cloudflare about Hyperdrive.
2. **Deploy all from one merge**, the test estate first.
3. **Script adding an estate**, back up files, and practise restoring one.
4. **Admin app: health and activity.** Read only, behind Access.
5. **Admin app: combined data**, then the list of files.
6. **Admin app: support actions.**
7. **Admin app: seeing the app as a user.**

Real estates can join after step 3. The admin app's screens get their own plan first.

## Open questions

1. **Should someone who works at many estates sign in once?** Recommended: not yet. Separate accounts are the cost of separate apps.
2. **Which address do estates get?** Recommended: settle it before the first real estate. Passkeys and links in signed documents depend on it, so moving later is hard.
3. **May we see an estate's files by default, or only when it asks for help?** Recommended: totals and health always, files only with its permission.

## Sources

Limits were read on 2026-12-27: [Hyperdrive](https://developers.cloudflare.com/hyperdrive/platform/limits/), [Workers](https://developers.cloudflare.com/workers/platform/limits/), [D1](https://developers.cloudflare.com/d1/platform/limits/), [Neon](https://neon.com/docs/introduction/plans) and [GitHub Actions](https://docs.github.com/en/actions/reference/limits). What Void does comes from its 1.20 docs. None of it has been tried with a second estate.
