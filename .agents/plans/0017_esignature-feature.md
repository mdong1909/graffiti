---
date: 2026-12-22
title: Make signing the first feature, "esignature", of an estate app
status: approved, steps 1 to 10 done, step 11 waits for the owner
---

> Signing stops being its own tool: it becomes something you do to a PDF in Files. [`0021_merge-files-and-esignature.md`](0021_merge-files-and-esignature.md) replaces decision 14's tool and URL. Every signing rule below still holds.

## Goal

Graffiti is a document signing app today. It becomes an app that a managing agent uses to run one estate with its management council, and signing becomes its first feature, `esignature`. The whole app's design is in [`0018_estate-app-architecture.md`](0018_estate-app-architecture.md). This plan covers the feature-based repo structure, accounts and roles, and signing that is safe enough for a real contract. Later features get their own plans.

**Done when** a vendor and two council members have signed a real housekeeping contract on their phones, on a deployed copy, and the final PDF, its history and its seal check out.

## Owner decisions (2026-12-22)

Don't reopen these without the owner.

**Product**

1. It is a product for managing agents. Each installation serves one estate. Running several installations is out of scope.
2. The estate owns its data. If the managing agent changes, the new one takes over the same app with new logins.
3. Employees and council members have accounts. Vendors, residents and contractors don't.

**People**

4. Three roles: admin, managing agent employee, council member. The owner is the only admin for now, and a better rule comes later.
5. Agents and admins create and send documents. Council members see everything, drafts included, and sign when asked.
6. Accounts are invite-only: invited by email, with the role chosen in the invite. The public sign-up page goes away.
7. When someone leaves, their account is switched off and their name stays on what they did. Their open work goes to the admin, and signatures still waiting on them are flagged so another person can sign instead.

**Signing**

8. The vendor signs first, then the council members.
9. Council members log in to sign, and confirm each contract with their password or a passkey. Vendors sign from the emailed link.
10. A contract locks once it's sent. To change it, cancel it and send a new one. The only exception is replacing a signer who has left.
11. If anyone refuses to sign, the whole contract stops, as it does today.
12. PDFs are sealed with our own certificate for now. A recognised provider may come later.
13. Remove public profiles, webhooks, team single sign-on and personal teams.

**Structure**

14. One app, organised by feature the way gravity is: each feature is a tool in `src/tools/<tool>/`. This one is named `esignature`, in folders and in the URL.
15. Today's `Team` record stays underneath as the estate, hidden from users. Don't rip `teamId` out of the schema.

## Target structure

This follows gravity's app (`apps/gravity` in the gravity repo, checked out beside this one). Gravity calls a feature a **tool**, and keeps all of a tool's code in one folder. Before steps 3, 4, 6 and 7, read its `apps/gravity/AGENTS.md`, its `gravity-tools` and `fate` skills, and `src/tools/emoji`, the tool it names as the one to copy. Follow its shape and write our own code. Never edit gravity.

```
apps/graffiti/
  pages/(tools)/esignature/    thin pages, served at /esignature
  pages/(recipient)/sign/      vendor signing links, unchanged
  routes/api/                  only what fate can't carry
  crons/ workflows/            thin; call into a tool or src/server
  middleware/
  db/schema/                   every table; migrations stay in one place
  src/
    tools/
      esignature/
        tool.ts                defineTool(...): name, icon, address
        views.ts               the fate views its pages read
        fate.server.ts         its fate types
        mutations.server.ts    its writes
        editor/                the document editor
        signing/               the signing screens and rules
        documents/             envelopes, recipients, fields, sending
        pdf/                   drawing, sealing, certificates
        emails/                its email jobs
    client/                    browser code every tool shares: layouts, sidebar, session, fate setup
    server/                    Worker code every tool shares: auth, estate, people, email, jobs, storage
      fate/policy.ts           who may see and change each type
    shared/                    code that runs in both
packages/                      unchanged; import rules stay in PACKAGE_IMPORTS
```

The folders inside `esignature` are a starting point. Gravity's tools are mostly flat, with a subfolder for a large part, and `esignature` has several large parts.

Gravity's rules to follow:

- A tool keeps its parts together, browser and server alike. A file that only runs in the Worker ends in `.server.ts`, and lint stops browser code importing one.
- Code goes in `src/client`, `src/server` or `src/shared` only when more than one tool needs it, or it belongs to the app itself (accounts, the estate, settings).
- Pages stay thin and import from those folders. One exported component per file.
- `tool.ts` is the only place a tool is described. Navigation and the command menu read it, so nothing lists tools by hand.
- One tool may import another's files directly, as in gravity.

Where we differ from gravity, on purpose:

- File names stay lowercase with dashes, as `AGENTS.md` says. Gravity names component files in PascalCase, and renaming everything would bury the moves.
- `areas.ts` keeps its hand-written list, checked by `areas.test.ts`. Gravity generates its lists, which isn't worth it for one or two tools.
- No live updates and no event log yet. They come with tasks and notifications.
- No "coming soon" tools. A tool gets its folder when it's built.

`packages/signing` keeps its name: it only holds the PDF sealing transports.

## Steps

Each of steps 1 to 10 is one pull request with its tests, merged before the next starts. Removals come first so there is less to move, and moves come before behaviour changes so the diffs stay readable. File counts are from 2026-12-22 and only show scale.

### Clear out

**1. Remove public profiles and webhooks.**
Includes external 2FA (`src/server/external-2fa`, `src/server/fate/external-2fa`), which delivers its codes through webhooks. Authenticator-app and email codes stay. Webhooks appear in about 90 files, including `triggerWebhook` calls across `src/server/document` and `src/server/envelope`, a job, and settings pages. Drop the `Webhook`, `WebhookCall` and `TeamProfile` tables. Keep avatars, which share `src/server/profile` with public profiles. Remove the matching E2E specs and the webhook section of `SECURITY.md`.

**2. Remove team single sign-on.**
`TeamAuthenticationPortal`, `/t/[teamUrl]/signin`, `src/server/auth/team-sso.ts`, `src/server/team/team-sso-provider.ts` and its settings page. Sign-in with Google, Microsoft and the instance's own OIDC provider stays.

### Reorganise, with no change in behaviour

**3. Move server code.** What only signing uses goes from `src/server/*` to `src/tools/esignature/`, renamed to `.server.ts`: `document`, `envelope*`, `recipient`, `field`, `pdf`, `signing`, `ai`, `share`, `folder`, `data-content`, `document-*`, their fate areas and their jobs. Accounts, the estate, email, storage, rate limits and the job runner stay in `src/server`. Add the lint rule that stops browser code importing `.server.ts` files. `fate generate` loads this code without the app's aliases, so server imports stay relative. Update `VOID_ADAPTERS` and the paths in `AGENTS.md`, `apps/graffiti/AGENTS.md`, `ARCHITECTURE.md` and `SECURITY.md`.

**4. Move components and browser code.** Signing's parts of `src/components`, `src/client`, `src/utils` and `src/shared` go into `src/tools/esignature/`. What every tool shares goes into `src/client`, and `src/components`, `src/providers` and `src/utils` go away, since gravity has none of them.

### Accounts

**5. One estate, invite-only.**

- Remove personal teams (`createPersonalTeam`, `onCreateUserHook`) and creating extra teams.
- Refuse any new account without a pending invite for that email, whatever the login method. `assertSignupAllowed` in `auth/hooks.ts` is where sign-ups are already refused.
- Let an invited person register from the invite link. Today accepting an invite needs an account that already exists.
- Add a setup command that creates the estate and the first admin.
- Make sure the estate can't be deleted with a person. `Team.ownerUserId` cascades and `deleteUser` tears down every team the user owns, which would now be the whole estate. End a membership instead of deleting it, and remove deleting your own account.
- Tests: no invite, a declined or reused invite, a different email from the invited one, and the same through Google.

**6. Three roles.**

- Replace the team roles with admin, agent and council. Team roles appear in about 100 files, so check named permissions (for example `esignature.send`) instead of role names.
- Put who may see and change each fate type in one file, `src/server/fate/policy.ts`, as gravity does. A test fails when a type has no rule there. API routes and jobs use the same rules.
- Fold the separate site-admin role into admin, so there is one kind of admin.
- Everyone in the estate sees every document, so remove the document visibility setting.
- Opening `/admin/users/[id]` directly shows a 500, because its loader doesn't fetch the user's teams. It works when reached from the users list. Fix it here if the page stays.
- Tests: each role tries what it may not do, through `/fate` and the API routes as well as the screens.

**7. Make it a tool, at a simpler address.** Add `tool.ts` with a `defineTool` and a small registry, and have the navigation and command menu read it. Pages move to `pages/(tools)/esignature/`, so `/t/[teamUrl]/documents` becomes `/esignature`, other team pages lose `/t/[teamUrl]`, and the team switcher goes. About 24 app files and 46 test files build `/t/` links. Vendors' `/sign/[token]` links don't change.

### Safe signing

**8. Confirm each contract once.**

- Council members must be signed in as the person asked to sign, and confirm with a password or a passkey. This is set by the app from who the signer is, not chosen by the sender.
- Vendors need only their link.
- Link a council signer to their account on `Recipient`, which holds only an email today. Tasks need it later.
- **Existing gap to fix:** `validateFieldAuth` checks the password or passkey only for `SIGNATURE` fields. A contract with only initials, a date or text completes with no confirmation. Check it on the server at completion (`complete-document-with-token.ts`).
- Someone who signs in with Google may have no password, so they need a passkey. Prompt for one before they reach a contract.
- A second tick in a checkbox group was twice not saved in time in `envelope-v2-field-groups-pdf.spec.ts`. Find out whether a real signer can lose a tick.

**9. Lock sent contracts and handle leavers.**

- The PDF is already locked after sending. Also refuse adding, removing or editing signers and fields, on the server and not only in the editor.
- Add one action, for agents and admins: replace a signer whose account is switched off. The old link stops working, the replacement gets a new one, and the history records both.
- **Existing trap:** `assertSenderNotDisabled` runs when a recipient opens, signs, refuses or completes a document. Switching off an agent blocks every contract they sent. Move their open contracts to the admin when the account is switched off, and keep the original sender's name in the history.

**10. Close the known gaps in `SECURITY.md`:** signed-in PDFs marked `Cache-Control: public`, client addresses taken from `x-forwarded-for`, and `AUTH_TRUSTED_KEY` working outside dev builds. The content security policy can only be enforced once reports from a deployed app are clean, so that one finishes in step 11.

### Prove it

**11. Run a real contract on a deployed copy.** Ask the owner before deploying, creating resources or setting any secret; each needs its own yes. A vendor and two council members sign on phones. Check the PDF, its history and its seal, then try to break it: a refusal, an expired link, a replaced signer, two people signing at once.

## Things to know

- `SECURITY.md` says the app has never been deployed. Steps 1, 2, 5 and 6 drop tables, columns or data on that basis. If that has changed, stop and ask.
- Drop tables and columns through `void db generate`, never by editing old migrations. A migration that drops anything needs `-- void:allow-destructive` in it, as #83 did, once its SQL has been reviewed.
- Never edit `packages/ui/gravity/`.

## Decided for later, not in this plan

The order is now in [`0018_estate-app-architecture.md`](0018_estate-app-architecture.md): files comes before tasks and notifications. Each has its own plan, and each is a tool in `src/tools/`:

1. **Tasks and notifications**, both shared by every feature. Tasks are what you must do: one person responsible, a history of changes, and closed by the real action (signing) rather than ticked off. Notifications are what happened, whether or not you're involved: a contract sent, signed, refused or completed. Email only when you must act, or when a contract is refused or completed. Gravity already splits it this way: a tool lists what is `waiting` on you beside the events it reports (its `gravity-tools` skill, "Notifications and the Inbox"), so start from that design. Until this lands, people rely on emails.
2. **Files.** Every file of the estate, with signing as something you do to a PDF. Planned in [`0019_files-feature.md`](0019_files-feature.md) and [`0021_merge-files-and-esignature.md`](0021_merge-files-and-esignature.md).
3. **Attendance:** the agent's employees clocking in. How to check they were on site is still open.
4. **Tenders:** vendors submit bids, the council votes, and the winner's contract goes to `esignature`.
5. **Feed**, built from the same activity record as notifications.
