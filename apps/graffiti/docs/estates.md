# Estates

Every estate runs as its own Void project, with its own database, files, secrets and accounts, all deployed from this repo. [`deploy/estates.json`](../deploy/estates.json) lists them:

| Key           | Holds                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------- |
| `slug`        | Its Void project                                                                          |
| `url`         | Its address, with no slash at the end                                                     |
| `environment` | The GitHub environment that keeps its deploy token, as the secret `VOID_TOKEN`            |
| `isTest`      | `true` for the one estate that takes each version first                                   |
| `isOnHold`    | `true` to leave it on the version it has. It then takes every migration it missed at once |

Nothing else in the repo knows which estates there are. What differs between two of them is a setting or a secret, never a branch or a check for one estate's name.

## What a merge does

1. The test estate deploys, with its pending migrations, and has to answer at `/api/health`. If it doesn't, no other estate is touched.
2. Every other estate that isn't on hold deploys at the same time as the rest, each with its own migrations. One failing doesn't stop the others.

To try one again, use **Re-run failed jobs**, on the newest run only: an older run deploys its own older commit over a newer version.

**Estates run different versions for a few minutes, or longer when one fails, so a migration has to work with the code before it.** Drop a column in a later merge than the one that stops using it.

## Adding an estate

Nobody has followed these steps yet. Each one creates something or changes production, so it needs the owner's go-ahead.

1. **Use a separate clone of the repo.** `void db set-url` has no option to name a project, and changes whichever one the clone is linked to. In the usual checkout that is `graffiti`.
2. In the clone's `apps/graffiti`, run `pnpm exec void project link` and choose **Create new project**. Don't commit the change it makes to `.void/project.json`.
3. Create a Neon project for it, in the same region as the others, and give Void its connection string:

   ```sh
   pnpm exec void db set-url
   ```

4. Put its secrets in a file outside the repo, and save a copy in a password manager. [`production.md`](production.md#secrets) says what losing each one means. Make new values with `openssl rand -hex 32`, and never copy another estate's:

   ```sh
   APP_URL=https://harbour-view.mdong.fyi
   BETTER_AUTH_SECRET=
   ENCRYPTION_KEY=
   ENCRYPTION_SECONDARY_KEY=
   SETUP_KEY=
   ```

   ```sh
   pnpm exec void secret sync <file> --project harbour-view --yes
   ```

5. Add its signing certificate ([SIGNING.md](../../../SIGNING.md)). Documents can't be sealed without one.
6. Create a GitHub environment for it that only `main` may use, and save a deploy token there:

   ```sh
   pnpm exec void project token create --project harbour-view --name github-actions --expires-in 90
   ```

   ```sh
   gh secret set VOID_TOKEN --env harbour-view
   ```

7. Add it to `estates.json` in a pull request. The merge deploys it.
8. Open `/setup` on its address, enter the `SETUP_KEY` and create the estate and its first admin. Then delete the key:

   ```sh
   pnpm exec void secret delete SETUP_KEY --project harbour-view
   ```

9. Set up its email domain. Until then its mail only reaches addresses verified on the platform.
10. Upload a document, send it, sign it and download the sealed copy.

## Renewing deploy tokens

Each token works for one project and lasts at most 90 days. An expired one fails that estate's deploys and leaves it on its old version. To replace one:

1. `pnpm exec void project token list --project <slug>` shows its id.
2. `pnpm exec void project token renew <id> --project <slug> --expires-in 90` prints a new one and stops the old one.
3. `gh secret set VOID_TOKEN --env <environment>` saves it.
