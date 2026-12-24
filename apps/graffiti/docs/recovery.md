# Recovery

What to do when production is broken, and what can't be undone. [production.md](production.md) has the commands for finding out what is wrong. Everything here changes production, so it needs the owner's go-ahead.

None of these steps has been rehearsed on graffiti yet. They come from the Void 1.20 and Neon documentation and this repository's code.

## What can be undone

| What             | Can it be undone?                                                                |
| ---------------- | -------------------------------------------------------------------------------- |
| A deploy         | Yes: [roll back](#a-bad-deploy) to an earlier one                                |
| A migration      | Only with a new migration or a [database restore](#lost-or-damaged-data)         |
| Database rows    | Yes, within Neon's history window                                                |
| Files in R2      | **No.** A deleted or overwritten file is gone, and nothing backs the bucket up   |
| Secrets          | **No.** Void doesn't show or keep old values, so set it again from your own copy |
| Emails           | **No**                                                                           |
| The Void project | **No.** `void project delete` also deletes its bucket and every file in it       |

## Before you need it

1. **Set Neon's history window**, in the Neon console under **Settings → Postgres**. It decides how far back a restore can go. Free projects keep at most 6 hours. Paid ones start at 1 day and can keep 7 days (Launch) or 30 (Scale), and Neon recommends 7 for production.
2. **Keep a copy of every secret** in a password manager, along with the signing certificate and its passphrase.

## A bad deploy

Rolling back is quickest, but it changes only the code. The database keeps its new schema, and files stay as they are.

1. Find the last good deployment:

   ```sh
   pnpm exec void project status
   ```

2. Roll back to it. If migrations have run since, Void lists them and asks first. Go ahead only if the older code works with the newer schema:

   ```sh
   pnpm exec void project rollback <deployment-id>
   ```

3. **Revert the bad commit on `main` before anything else merges.** The next merge deploys `main`, and would bring the problem back.
4. Check `/api/health`, sign in and open a document.

If the older code can't run on the new schema, leave the deployment alone and merge a fix instead.

## A failed migration

Postgres undoes the whole migration when one of its statements fails, and `void deploy` applies migrations before the new version goes live, so the old version keeps running on the old schema. Fix the migration in a new PR. `pnpm exec void db status` shows which ones were applied.

If a deploy had several migrations, the ones before the failure may have been applied. Don't edit those: add a new one.

## Lost or damaged data

A Neon restore replaces the **whole branch**: every database on it goes back to the chosen time, and everything written since is lost from the live database. For a few rows, it is safer to create a Neon branch from before the mistake and copy the rows back.

To restore everything:

1. **Choose the time.** Use Time Travel Assist in the Neon console to check that the data is right at that moment.
2. **Check what else is on the branch.** Any other database there is rewound too.
3. **Tell people to stop using graffiti.** It has no maintenance mode, and whatever they do before the restore is lost.
4. **Restore** the branch from its own history, under **Backup & Restore**. Neon first saves the current state as a branch named `<branch>_old_<time>`. The connection string stays the same, so `void db set-url` isn't needed.
5. **Check the schema** with `pnpm exec void db status`. Migrations applied after the chosen time are pending again. Until they run, the live code may expect columns that are missing. Rerun the `Deploy to production` job of the latest CI run on `main` to apply them, or roll back to a deployment that matches. If a migration caused the damage, revert it on `main` first.
6. **Compare with the files**, as below.

Keep the `_old_` branch until you're sure nothing is missing from it.

### After a restore, the database and files disagree

R2 isn't rewound with the database:

- A file added since then is still in R2, but no row points to it, so nobody can see it.
- A file permanently deleted since then has its row back, but opening it fails.
- A document signed since then goes back to waiting for signatures, although people may already hold the signed PDF. Collect those copies before asking anyone to sign again.
- Reminders and other emails sent since then may go out a second time, because the database no longer knows about them.

## Lost files

Files deleted in the app wait in the trash for 30 days, and can be put back from there. After that, or if an object is deleted straight from R2, the only copies are the ones people downloaded or were emailed.

## A leaked secret

Replace it where it was issued first, then in Void with `pnpm exec void secret put <NAME>`. [production.md](production.md#secrets) says what each change breaks.

- **Database password:** reset it in Neon, then run `pnpm exec void db set-url` straight away. The app may not reach the database in between.
- **Deploy token:** [renew it](../../../README.md#deployment), which stops the old one.
- **Signing certificate:** ask whoever issued it to revoke it, then set the new one. Documents that are already sealed keep the old signature.

## The platform is down

If `https://api.mdong.fyi` or every app on `mdong.fyi` is failing, the problem is the Void platform and not graffiti. `void platform status` checks it, and Void's maintenance guide (`node_modules/void/docs/guide/platform/installation/maintenance.md`) covers repair and disaster recovery.
