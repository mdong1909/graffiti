---
date: 2026-12-25
title: Record WhatsApp polls and votes in Graffiti
status: proposed
---

## Goal

The council keeps discussing and polling on WhatsApp. Graffiti records each poll, who voted for what, and what was decided, without anyone copying it over.

## Owner decisions (2026-12-25)

- It is automatic, and uses the owner's spare number.
- It runs only on Cloudflare, through Void.
- It checks WhatsApp once an hour.
- Building it is for later. This pull request is only the plan.

## What it costs

**No new monthly charge expected**, as long as the account's Workers Paid allowance has room, plus whatever the spare number's plan costs now.

The listener checks in every hour instead of staying connected. At up to a minute each time:

| Usage                         | A month    | Included in Workers Paid |
| ----------------------------- | ---------- | ------------------------ |
| Durable Object time at 128 MB | 5,606 GB-s | 400,000 GB-s             |
| Check-ins                     | 730        | 1,000,000 requests       |

- The allowance is shared by everything on the account. Past it, Cloudflare charges $12.50 per million GB-s and rounds up, so $12.50 is the likely most this could add. Check the account's usage before going live.
- Staying connected all month would use 336,384 GB-s. That fits too, but leaves little for anything else, and nobody needs votes sooner than the next hour.
- The Void platform already needs a paid Workers for Platforms plan; that isn't a new cost. Confirm that Workers Paid is on as well.
- No AI is involved, so there is no charge per poll.

Figures are from Cloudflare's [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) on 2026-12-25, for 730 hours a month.

What it costs in attention: WhatsApp has to be opened on the phone with the spare number at least every 14 days, or WhatsApp disconnects the listener.

Cloudflare Containers were the other choice, at about $1.74 a month on top of Workers Paid. They lose their disk at each restart, so the session would need storing elsewhere anyway. They are the fallback if the library doesn't fit in a Durable Object.

## The risk to accept first

This uses [Baileys](https://github.com/WhiskeySockets/Baileys), an unofficial library. WhatsApp says linking an account to unofficial versions [violates its terms](https://faq.whatsapp.com/1217634902127718) and can lead to a temporary or permanent ban. The listener never sends anything, which should attract less attention, but nothing guarantees that.

- Use only the spare number. Never link a council member's own.
- A ban loses the number, not the records: those are in Graffiti. Polls are then entered by hand until another number joins.
- A WhatsApp update can break the library until it is fixed.

## How it works

```
cron, every hour -> Durable Object (spare number) <-> WhatsApp group
                              |
                              v
                      Graffiti's Postgres
```

1. The spare number joins the group as an ordinary member, named so people know what it is ("Graffiti records").
2. An admin links the listener to that number by scanning a QR code in settings, like WhatsApp Web.
3. Every hour it connects, collects what WhatsApp held for it, and disconnects. It keeps the polls and votes of the groups it follows, and drops everything else.
4. Graffiti matches each voter's phone number to the WhatsApp number on their account.
5. Someone allowed to confirms the outcome, and the poll becomes a decision.

### The listener

- `apps/graffiti/durable-objects/whatsapp-listener.ts`, with `defineDurableState` from `void/durable`, started by `crons/check-whatsapp.ts`. It ships with the app, so there is no second deployment, server or shared secret.
- Its storage holds the WhatsApp session, encrypted with `ENCRYPTION_KEY`, and each poll's options and key, since a vote carries only hashes of the options.
- It uses Baileys 7.2.2 or later, because earlier 7.x versions have a critical vulnerability. Version 7 decrypts votes itself, and tries both the hidden ID and the phone number that WhatsApp may use for a voter.
- Baileys expects Node, so it needs small adapters on Workers: opening the socket through `fetch`, and loading its WebAssembly at build time. Open-source projects do this ([whatsflare](https://github.com/dannybyarun/whatsflare), MIT, is one), but none of those read documents polls. Don't copy from slimefolk-whatsapp, which is AGPL.
- History sync is off, since memory is limited to 128 MB.
- It logs ids and counts, never message text.

### Graffiti

- **Tables** in `apps/graffiti/db/schema/polls.ts`: `Poll`, `PollVote` and `PollDecision`. Votes are only ever added, so a changed vote keeps its history and the latest one counts. A withdrawn vote is a row with no options.
- **Saving** is a server function the listener calls. WhatsApp's message ids are unique keys, so a repeat changes nothing.
- **Tool** `src/tools/polls`: a list of polls, and a page for each with its votes, who hasn't voted, and its outcome. Pages read through fate.
- **Permissions**: `polls.view` for agents and council, `polls.decide` for whoever the owner picks.
- **Feed**: an event when a poll opens and when it's decided, not one per vote.
- **Unknown voters** show by phone number until someone links them to a person, once.

### Discussions

Replying `#save` to a message records that message on the group's latest poll. The reply carries the text it quotes, so the listener needs no copy of the conversation.

## Limits

- Polls sent before the number joined, or whose original message the listener never received, can't be read. They are entered by hand.
- Votes appear up to an hour late. They should wait at WhatsApp between check-ins; step 1 checks this.
- A WhatsApp poll doesn't say what was decided, so a person always confirms it.

## Steps

1. **Trial.** Run the listener in the local dev server, which uses the same runtime as Cloudflare, with the spare number in a test group of at least three people. Then, with the owner's go-ahead, repeat it on Cloudflare for a few days. Continue only if all of these hold:
   - A group vote gives the voter and their choice.
   - The voter's phone number is there, also for someone who isn't a contact.
   - Changing and withdrawing a vote come through.
   - Votes cast between check-ins arrive at the next one, and after a deploy.
   - A `#save` reply carries the quoted text.
   - It stays within 128 MB and the platform's CPU limit (50 ms a request by default, 30 seconds at most), and the app's bundle still deploys.
2. **Sketch** the polls list and poll page in `apps/design`, with alternatives for the owner to pick from.
3. **Record polls**: the tables, saving and matching, tested with the events saved from step 1, with names and numbers replaced.
4. **Screens**: the polls tool, confirming an outcome, linking a voter, and adding a poll by hand. This is useful even if the listener is banned.
5. **Go live**: tell the group, add the number and link it. Each needs the owner's go-ahead. Check the first month's Durable Object usage against the estimate.
6. **Watch it**: email the admins when WhatsApp logs it out, or when three check-ins in a row have failed.
7. **Discussions**: the `#save` reply.

## Privacy

- Tell the group before the number joins: what is recorded, who sees it, and how to object.
- The listener receives every message in the group, so whoever controls it could read them. Its stored session is treated like a password.

## Questions for the owner

1. Who should count as not having voted: council members only, or everyone in the group? The plan assumes council members.
2. Who may confirm an outcome? The plan assumes agents.
3. Which groups should it follow? The plan assumes one.
