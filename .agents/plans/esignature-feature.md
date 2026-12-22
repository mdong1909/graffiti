---
date: 2026-12-22
title: Make signing the first feature, "esignature", of an estate app
status: approved, step 1 not started
---

## Goal

Graffiti is a document signing app today. It becomes an app that a managing agent uses to run one estate with its management council, and signing becomes its first feature, `esignature`. This plan covers the feature-based repo structure, accounts and roles, and signing that is safe enough for a real contract. Later features get their own plans.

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

14. One app, organised by feature. The feature is named `esignature`, in folders and in the URL.
15. Today's `Team` record stays underneath as the estate, hidden from users. Don't rip `teamId` out of the schema.

## Target structure

Void needs `pages/`, `routes/`, `crons/`, `workflows/`, `middleware/` and `db/` at the app root, so those stay as thin entry points.

```
apps/graffiti/
  pages/ routes/ crons/ workflows/ middleware/   thin entry points
  db/schema/                                     every table; migrations stay in one place
  src/
    core/                 estate, people, permissions, auth, files, email, jobs
    features/
      esignature/
        server/           queries and rules (document, envelope, recipient, field, pdf, sealing, ...)
        data/             fate types and mutations
        components/
        client/
        jobs/
packages/                 code that knows nothing of the tables; import rules unchanged
```

Import rules, enforced by lint beside `PACKAGE_IMPORTS` in the root `vite.config.ts`:

- A feature may import `core` and `packages`.
- `core` never imports a feature. The only exceptions are the central lists: the job registry and the fate `areas.ts`.
- A feature never imports another feature's internals. When one needs another, it goes through a single public file in that feature.

Don't add folders for features that don't exist yet. `packages/signing` keeps its name: it only holds the PDF sealing transports.

## Steps

Each of steps 1 to 10 is one pull request with its tests, merged before the next starts. Removals come first so there is less to move, and moves come before behaviour changes so the diffs stay readable. File counts are from 2026-12-22 and only show scale.

### Clear out

**1. Remove public profiles and webhooks.**
Includes external 2FA (`src/server/external-2fa`, `src/server/fate/external-2fa`), which delivers its codes through webhooks. Authenticator-app and email codes stay. Webhooks appear in about 90 files, including `triggerWebhook` calls across `src/server/document` and `src/server/envelope`, a job, and settings pages. Drop the `Webhook`, `WebhookCall` and `TeamProfile` tables. Keep avatars, which share `src/server/profile` with public profiles. Remove the matching E2E specs and the webhook section of `SECURITY.md`.

**2. Remove team single sign-on.**
`TeamAuthenticationPortal`, `/t/[teamUrl]/signin`, `src/server/auth/team-sso.ts`, `src/server/team/team-sso-provider.ts` and its settings page. Sign-in with Google, Microsoft and the instance's own OIDC provider stays.

### Reorganise, with no change in behaviour

**3. Move server code** from `src/server/*` into `core` and `features/esignature`, and add the lint rules above. `fate generate` loads this code without the app's aliases, so server imports stay relative. Update `VOID_ADAPTERS` and the paths in `AGENTS.md`, `apps/graffiti/AGENTS.md`, `ARCHITECTURE.md` and `SECURITY.md`.

**4. Move components and browser code** the same way (`src/components`, `src/client`, `src/utils`, `src/shared`). Most of `components/general` and `components/dialogs` is signing.

### Accounts

**5. One estate, invite-only.**

- Remove personal teams (`createPersonalTeam`, `onCreateUserHook`) and creating extra teams.
- Refuse any new account without a pending invite for that email, whatever the login method. `assertSignupAllowed` in `auth/hooks.ts` is where sign-ups are already refused.
- Let an invited person register from the invite link. Today accepting an invite needs an account that already exists.
- Add a setup command that creates the estate and the first admin.
- Tests: no invite, a declined or reused invite, a different email from the invited one, and the same through Google.

**6. Three roles.**

- Replace the team roles with admin, agent and council. Team roles appear in about 100 files, so check named permissions (for example `esignature.send`) instead of role names, and let each feature declare its own.
- Fold the separate site-admin role into admin, so there is one kind of admin.
- Everyone in the estate sees every document, so remove the document visibility setting.
- Tests: each role tries what it may not do, through `/fate` and the API routes as well as the screens.

**7. Simpler addresses.** `/t/[teamUrl]/documents` becomes `/esignature`, other team pages lose `/t/[teamUrl]`, and the team switcher goes. About 24 app files and 46 test files build `/t/` links. Vendors' `/sign/[token]` links don't change.

### Safe signing

**8. Confirm each contract once.**

- Council members must be signed in as the person asked to sign, and confirm with a password or a passkey. This is set by the app from who the signer is, not chosen by the sender.
- Vendors need only their link.
- **Existing gap to fix:** `validateFieldAuth` checks the password or passkey only for `SIGNATURE` fields. A contract with only initials, a date or text completes with no confirmation. Check it on the server at completion (`complete-document-with-token.ts`).
- Someone who signs in with Google may have no password, so they need a passkey. Prompt for one before they reach a contract.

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

In this order, each with its own plan:

1. **Tasks and notifications**, both shared by every feature. Tasks are what you must do: one person responsible, a history of changes, and closed by the real action (signing) rather than ticked off. Notifications are what happened, whether or not you're involved: a contract sent, signed, refused or completed. Email only when you must act, or when a contract is refused or completed. Until this lands, people rely on emails.
2. **Document management.** Finished contracts are filed there automatically.
3. **Attendance:** the agent's employees clocking in. How to check they were on site is still open.
4. **Tenders:** vendors submit bids, the council votes, and the winner's contract goes to `esignature`.
5. **Feed**, built from the same activity record as notifications.
