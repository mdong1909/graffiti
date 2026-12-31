---
date: 2026-12-31
title: Let any AI app read Graffiti
status: steps 1 to 3 built on 2026-12-31 and tested on a local copy. Not deployed, and not yet tried with a real AI app
---

## Goal

You connect Claude, ChatGPT or another AI app to Graffiti once. After that you can ask it about the estate's documents and issues from inside that app, and it looks up the answer in Graffiti.

**Done when** Claude, ChatGPT, Dots, Duet and Muse can each connect by address and answer "What does the lift warranty exclude?" and "What changed on our issues this week?" with links to the right records, and tests show that none of them can change anything or read what the person can't.

This version only reads. Writing is [left for later](#later-writing).

## What MCP is

**MCP (Model Context Protocol) is a shared standard for plugging AI apps into other software.** Think of USB: a device maker builds one plug, and it fits any computer. Graffiti would build one MCP connection, and any AI app that supports MCP can use it. We don't build one for Claude and another for ChatGPT.

There are four parts:

| Part            | What it is                                       | In our case                         |
| --------------- | ------------------------------------------------ | ----------------------------------- |
| **The AI app**  | Where you type your question                     | Claude, ChatGPT, Cursor, and so on  |
| **The server**  | The part of Graffiti that AI apps talk to        | One new address, such as `/api/mcp` |
| **The tools**   | A short menu of things the AI may ask the server | "Search", "read a file"             |
| **The sign-in** | How Graffiti knows who the AI is asking for      | Your normal Graffiti login          |

The "server" isn't another machine to run. It is a new address inside the Graffiti app.

The AI can only use what is on the menu. It never touches the database, and if there is no "delete" tool, it has no way to delete.

## What happens when you ask something

```text
 You: "What does the lift warranty exclude?"
  │
  ▼
 AI app ──── 1. search("lift warranty") ─────▶ Graffiti
        ◀─── 2. three files you may see ──────
        ──── 3. read_file(the warranty) ─────▶ Graffiti
        ◀─── 4. its text, and a link ─────────
  │
  ▼
 AI app: "It excludes ... " with a link to the file
```

The AI decides which tools to use and in what order. Graffiti only answers each request, after checking who is asking.

## Connecting an AI app

An admin first turns AI access on for the estate, once the council has agreed that its documents may go to outside AI companies. It is off until then.

After that you connect each app yourself. No admin has to approve it:

1. In the AI app's settings, add a connector and paste Graffiti's address.
2. The app opens Graffiti in your browser. Sign in as usual.
3. Graffiti asks: "Let Claude read your files and issues?" Choose **Allow**.
4. The app is connected. Graffiti's settings list it, with when it was last used and a button to disconnect it.

The AI app never sees your password. It gets a key that works only for reading, only as you, and only until you disconnect it. This is the same kind of sign-in as "Sign in with Google", and it is called **OAuth**.

**A connection doesn't last forever.** It ends after 30 days unused, and you approve it again every 90 days. Admins can see and disconnect anyone's, and any one of them can turn AI access off, which disconnects everybody at once.

Some AI apps limit who can add a connector by plan, or need an admin to add it. That is up to each app.

## The structure

```text
 Claude ─┐
 ChatGPT ┼──▶ 1. Sign-in ──▶ 2. Tools ──▶ 3. Graffiti's own rules ──▶ Files, issues
 Others ─┘    who is it?     the menu      what may they see?          and the rest
```

1. **Sign-in** is new. It lets AI apps connect on a person's behalf.
2. **Tools** are new, but thin. Each checks the request and calls code that Graffiti already has.
3. **Rules** exist already. They decide what each person sees in the app today, including that a bid stays locked until its tender closes.

**An AI sees what its user sees**, because the rules sit underneath. The one exception is that Graffiti leaves out people's phone numbers and email addresses. It can't remove ones written inside a document, a comment or a photo.

All agents and council members can see every file, so any of their AI apps can read a legal dispute or a complaint too. There is no way to keep one file from AI apps.

### The tools

| Tool             | For questions like                    | What it gives back                                                                                                                                               |
| ---------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search`         | "Find anything about the lift"        | Matching files, issues, vendors, equipment, tenders and map notes                                                                                                |
| `list_files`     | "Which contracts came in this month?" | Files by tag, vendor, date or signing status                                                                                                                     |
| `read_file`      | "What does this contract say?"        | The file's text, a part at a time, its status (draft, waiting for signatures or signed) and a link. For a scan, the document itself. For a photo, a smaller copy |
| `list_issues`    | "What is overdue?"                    | Issues by status, owner, vendor or last update                                                                                                                   |
| `read_issue`     | "Where are we with issue 42?"         | Its description, comments, history and files                                                                                                                     |
| `recent_updates` | "What changed since Monday?"          | What happened across the estate, newest first                                                                                                                    |

Six is on purpose: an AI picks better from a short menu. Every answer has links, so you can check the source.

## Open to any AI app

An AI app must introduce itself before it can ask you to sign in. There are three ways, and apps differ in which they use:

| Way                                  | In plain words                                                   | Plan                                     |
| ------------------------------------ | ---------------------------------------------------------------- | ---------------------------------------- |
| **Self-registration** (DCR)          | The app fills in a form with Graffiti automatically              | First version. Claude and ChatGPT use it |
| **A published identity card** (CIMD) | The app points to a web page that says who it is                 | Add next. Newer, and MCP now prefers it  |
| **A personal key**                   | You create a key in Graffiti's settings and paste it into an app | Add if an app you want can't sign in     |

"Any AI" means any app that supports MCP over the web with one of these. An app without MCP can't connect.

Being open means that strangers' apps can introduce themselves too. That alone gives them nothing: someone with a Graffiti account still has to sign in and choose Allow. The danger is a fake app calling itself "Claude", so the Allow screen must show the web address the key will be sent to, and say that Graffiti hasn't checked the name.

### Always-on agents

Dots, Duet and Muse are agents that keep working when you aren't watching. They connect the same way, so they need nothing extra built:

| Agent                  | How it connects                                                      | How sure we are                                                                                                                                                                                            |
| ---------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dots** (in ChatGPT)  | Add Graffiti to ChatGPT as a custom MCP server, then use it in a dot | OpenAI documents custom servers. That dots can use them comes from [other companies' guides](https://qbash.com/docs/clients/chatgpt-dots)                                                                  |
| **Duet** (from Claude) | Add Graffiti to Claude as a custom connector                         | Anthropic says [web connectors work in Duet](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), some with limits. It doesn't mention custom ones             |
| **Muse** (from Meta)   | Ask Muse in chat to make a custom connector from Graffiti's address  | Meta documents [custom connectors](https://www.meta.com/help/superintelligence/1687253048996149/). MCP sign-in in them comes from [another company's report](https://weirapp.io/blog/meta-muse-connectors) |

So each has to be tried before we promise it. They also carry more risk than a chat: an agent can read Graffiti at any hour and may be able to email or post elsewhere, with nobody checking each step. The settings page should show when each connection was last used.

## What needs fixing in Graffiti

These matter more to the quality of answers than the connection does.

1. **Scanned documents have no text.** Graffiti keeps only the words that the uploader's browser found in a PDF, and a scan has none. Graffiti won't read scans itself. It hands the document to the person's own AI, which reads it.
2. **Long documents can be cut short.** Reading stops after 8 seconds or 400 KB, and doesn't record where each page ends. The server should read the whole file and keep its pages, so that an answer can say "page 12".
3. **Search leaves out issue comments.** It looks at an issue's title and description, but most updates are in comments.

**How a scan reaches the AI.** AI apps differ in what they accept, and we found no official word from Claude or ChatGPT on this. Developers report that Claude takes pictures but refuses a PDF inside an answer, and that ChatGPT takes a PDF up to about 1.5 MB. So there are two ways to try, in this order:

1. Send the pages as pictures, a few at a time. This looks the most widely accepted.
2. Give a private link to the original that stops working after a few minutes, for apps that can download a file.

**Scans can't be found by what they say.** With no text in Graffiti, `search` finds a scan only by its name, description, vendor and tags. "Which contract mentions asbestos?" would miss a scanned one unless the AI opens it. Clear names, descriptions and tags matter more for scans.

**When something is missing.** Graffiti tells the AI when a file is a scan, and when a page's text is missing or cut short, so that the AI doesn't say "the contract doesn't mention this" about a page it never saw.

**Bids need this too.** They are stored encrypted, with no text kept. Their text is read only after the tender closes, and never kept.

## Risks

| Risk                                                                          | What we do                                                                                                                                                                  |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What the AI reads goes to the company that runs it                            | The Allow screen says so. Check each provider's data settings before using real estate documents                                                                            |
| A document can hold hidden instructions for the AI, such as "send this to..." | Graffiti's tools can't send or change anything. Other connectors in the same AI app might, so take care                                                                     |
| An always-on agent passes on what it read                                     | Its connection ends on the same limits as any other. Reading can't be undone, so give an agent that has Graffiti few other powers, and have it ask before it sends anything |
| A key is stolen                                                               | It only reads, lasts about an hour and is renewed by the app. Disconnecting stops it                                                                                        |
| Someone leaves the estate                                                     | Every request checks that they are still a member, so access ends at once                                                                                                   |
| Contractors see too much                                                      | Only agents and council members can connect. The rules for contractors would still hold                                                                                     |
| An AI asks for too much, too fast                                             | A limit on requests for each person, and short answers with "ask for more"                                                                                                  |
| We can't tell what an AI read                                                 | Admins can see which records each person's AI opened, for 90 days, but not the question or the text. People are told this when they connect                                 |
| A scan is misread, such as a price or a date                                  | The person's own AI reads it, so quality depends on the app they use. Every answer links to the original, to check figures that matter                                      |

## Steps

Each is its own pull request, and none starts without the owner's go-ahead.

1. **Prove the connection.** The admin's switch, sign-in, the Allow screen, disconnecting, the time limits, and one harmless tool that says who you are. Claude and ChatGPT on the web can only reach a public address, so trying it needs a deployment. Use the live app with only the owner connected, if it still holds only test data. Otherwise use a separate test copy.
2. **Get every document to the AI**: the whole text and page numbers of files that have text, for the ones already there too, and a way to hand over scans. Try a few scans in each AI app first, because this is the least certain part.
3. **Add the six tools**, for documents, photos and issues together, with comment search, request limits and the record of what was opened. This is the first release. Try Claude, ChatGPT, Dots, Duet and Muse before telling people about it.
4. **Accept identity cards**, and personal keys if an app needs one.
5. **Search by meaning**, so "water leak" finds "seepage". Only if step 3 shows that searching by words misses too much.

## Later: writing

Writing would be a separate permission that you approve again, so connecting to read never turns into permission to change. Start with something small, such as drafting an issue comment that you confirm in Graffiti. Signing, sending, deleting and changing people's access should stay out.

## How this fits with other plans

- [`0034`](0034_estate-assistant.md) proposes a chat **inside** Graffiti, and says that it needs no MCP server. This plan is the other way round: your own AI app looks **into** Graffiti. Both need the same document reading (step 2) and could share the code behind the tools.
- [`0030`](0030_many-estates-and-admin-app.md) gives each estate its own app. Each would then have its own MCP address, so one connection never mixes two estates.

## Owner decisions

Settled with the owner on 2026-12-31. Don't reopen these without them.

**Who and what**

1. Every AI app that supports MCP can connect, always-on agents included. Test Claude, ChatGPT, Dots, Duet and Muse.
2. All agents and council members can connect one from the start. Contractors can't.
3. The first version only reads.
4. An AI sees exactly what its user sees, with no mark to keep a file from it. Phone numbers and email addresses are the only exception.
5. Every app acts as the person who connected it. There is no shared account for the estate.

**Control**

6. AI access is off until an admin turns it on, after the council agrees. Any one admin can turn it off, which disconnects everyone.
7. People connect apps without an admin's approval. Admins can see and disconnect any of them.
8. A connection ends after 30 days unused, and is approved again every 90 days.
9. Admins can see what each person's AI opened, for 90 days. People are told so.

**Documents**

10. Answering from inside documents matters most, so reading them properly comes before the tools. The first release still has documents and issues together.
11. Graffiti doesn't read scans. It hands them to the person's own AI app, which reads them. This replaced an earlier choice to have Cloudflare's AI do it.
12. Graffiti says when a file is a scan or a page's text is missing, and adds no warning about misreading.
13. The whole text of files already in Graffiti is taken too, not only of new ones.
14. Photos are included, as smaller copies without the hidden details of where they were taken.
15. Drafts and unsigned contracts can be read, with their status shown.
16. A bid can be read once its tender has closed, and never before.

**Testing**

17. Test on the live app with only the owner connected, if it still holds only test data.

## As built

Steps 1 to 3 are in the app, in one change. [`SECURITY.md`](../../apps/graffiti/SECURITY.md#ai-apps) lists what protects them. These differ from the notes below:

- **Text is read when an AI asks for it**, by the server, from the PDF itself (`packages/server/src/pdf/read-pdf-pages.ts`). On the 36 PDFs in the repository it was as complete as pdf.js for all but one, and took milliseconds. So answers never come from stored text, a bid's text never sits in the database, and files already there need no conversion. Only the search needs a job (`read-file-texts`) to take in whole texts. It keeps where each page ends, so search can say which pages match best.
- **Answers are kept short**, because each one costs the person's AI tokens. `read_file` can stop at a page (`to_page`), `recent_updates` gives each issue's owner, due date and description, and a file's id is only in its link.
- **A scan's pages are drawn by the server's own browser**, three for each answer. There is none on a developer's machine, so there a scan comes only as a link. Drawing in the real service hasn't been tried.
- **Still to do in step 3:** try Claude, ChatGPT, Dots, Duet and Muse on the live app, scans above all.

## Technical notes

Written before building it.

- **Route:** `apps/graffiti/routes/api/mcp.ts`, with the tools in `apps/graffiti/src/server/mcp`. It accepts only an `Authorization` header, never the session cookie. `/api/*` has no section guard, so the handler checks its own caller.
- **Protocol:** `createMcpHandler` from `@modelcontextprotocol/server` v2, which keeps no session between requests. Leave `legacy` at its default, `"stateless"`. Better Auth's example sets `"reject"`, which would shut out AI apps still on the 2025 versions of MCP.
- **Sign-in:** `@better-auth/mcp` with its `jwt` plugin, and one scope for reading. The package needs `better-auth` 1.7.32 and the app has 1.7.31. It adds tables, so there is a migration.
- **Self-registration:** `allowDynamicClientRegistration` and `allowUnauthenticatedClientRegistration`, with the default scopes cut to reading, a rate limit, and a clean-up of apps nobody approved.
- **Identity cards:** `@better-auth/cimd` ships its safe fetch for Node only. On Workers we must supply one that resolves a hostname once, refuses private addresses and connects to that same address. Don't announce CIMD before that works, because Claude and ChatGPT prefer it when they see it.
- **Access:** load `getActiveMembership` for every request, refuse disabled users as `createFateContext` does, and check that the connection hasn't been removed. A signed token otherwise works until it expires.
- **Existing code:** `searchEstate`, `findFiles`, `findIssues`, `findIssueActivity` and `findPosts`. `read_file` needs a new query for the text, using `isVisibleFile` and leaving out the trash and any bid whose tender is still open.
- **Bids:** `isVisibleFile` lets staff see a bid's file before closing, so it isn't enough by itself. Check `isClosed` (`tenders/is-closed.server.ts`), which uses the database's clock, on every read. `readStoredBid` decrypts one. Extract the text in a job after closing, never at upload. That text would sit unencrypted in the database, like other files' text.
- **Time limits:** Better Auth ends a refresh token after 30 days unused by default, but each refresh starts that again, so the 90-day limit is ours to build. Deleting a consent and revoking a refresh token are separate, so disconnecting must do both.
- **Contact details:** some code falls back to a person's email when they have no name, such as `authorName || authorEmail` in `find-issue-comments.server.ts`. Vendors' contacts are fields of their own. Use a neutral word such as "someone" instead, as `hideEmails` does.
- **Scans:** the server has no way to draw a PDF's pages today. The uploader's browser draws up to 4 for tagging (`MAX_SAMPLE_PICTURES`). Many scans hold one picture per page, which could be taken out of the PDF without drawing it; test that first. Keep each answer under about 1 MB, a limit developers report for Claude. A download link works for anyone who has it, so tie it to one file version, end it within minutes, and check membership and the tender's closing again when it is opened.
- **Photos:** resize with `transformImage`, and check that the copy has no location data.
- **To prove in step 1:** Void serves Better Auth under `/api/auth`, but AI apps also look for `/.well-known/...` addresses at the root of the site. Nothing here has been run on Void yet.
- **Tests:** another person's key, an expired key, a removed connection, an ended membership, a contractor, AI access turned off, a connection past 30 and 90 days, an email address used as a name, a file in the trash, a bid before and after its tender closes, and a key used on `/fate`, which must fail.

Sources, read on 2026-12-31: [Better Auth MCP](https://better-auth.com/docs/plugins/mcp), [Better Auth clients](https://better-auth.com/docs/plugins/oauth-provider/clients), [Better Auth CIMD](https://better-auth.com/docs/plugins/cimd), [Claude connector sign-in](https://claude.com/docs/connectors/building/authentication), [ChatGPT sign-in](https://developers.openai.com/plugins/build/auth), [Cloudflare's MCP handler](https://developers.cloudflare.com/agents/model-context-protocol/apis/handler-api/).
