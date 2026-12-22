---
name: create-documentation
description: Generate markdown documentation for a module or feature
---

You are creating proper markdown documentation for a feature or guide in the Documenso documentation site.

**Read [WRITING_STYLE.md](../../../WRITING_STYLE.md) first** for tone, formatting conventions, and anti-patterns to avoid.

## Your Task

1. **Identify the scope** - Based on the conversation context, determine what feature or topic needs documentation. Ask the user if unclear.
2. **Identify the audience** - Is this for Users, Developers, or Self-Hosters?
3. **Read the source code** - Understand the feature, API, or configuration being documented.
4. **Read existing docs** - Check `apps/docs/content/docs/` for documentation to update.
5. **Write comprehensive documentation** - Create or update Markdown docs following the patterns below.
6. **Update navigation** - Add to `apps/docs/.vitepress/sidebar.ts` if creating a new page.

## Documentation Framework

This project uses [VitePress](https://vitepress.dev). All documentation lives in `apps/docs/content/docs/` as Markdown files. The VitePress config is in `apps/docs/.vitepress/`.

## Documentation Structure

```
apps/docs/content/docs/
├── index.md               # Landing page with audience navigation
├── users/                 # Application usage guides
│   ├── getting-started/   # Account creation, first document
│   ├── documents/         # Upload, recipients, fields, send
│   │   └── advanced/      # AI detection, visibility, placeholders
│   ├── templates/         # Create and use templates
│   ├── teams/             # Overview, members, SSO, preferences, billing
│   │   ├── single-sign-on/
│   │   └── preferences/
│   └── settings/          # Profile, security, API tokens
├── developers/            # API and integration docs
│   ├── getting-started/   # Authentication, first API call
│   ├── api/               # Documents, recipients, fields, templates, teams
│   ├── webhooks/          # Setup, events, verification
│   ├── embedding/         # Authoring, direct links, CSS vars, SDKs
│   │   └── sdks/          # React, Vue, Svelte, Solid, Preact, Angular
│   ├── examples/          # Common workflows
│   ├── local-development/ # Quickstart, manual
│   └── contributing/      # Contributing guide
├── self-hosting/          # Self-hosting documentation
│   ├── getting-started/   # Quick start, requirements, tips
│   ├── deployment/        # Docker, docker-compose, Kubernetes, Railway
│   ├── configuration/     # Environment, database, email, storage
│   │   ├── signing-certificate/  # Local, Google Cloud HSM, timestamp
│   │   └── advanced/      # OAuth providers, AI features
│   └── maintenance/       # Upgrades, backups, troubleshooting
├── concepts/              # Shared across audiences
│   └── ...                # Document lifecycle, field types, signing
├── compliance/            # eSign, GDPR, standards, certifications
└── policies/              # Terms, privacy, security, licenses
```

### Where to Put Documentation

| Type                | Location                                         | When to use                                        |
| ------------------- | ------------------------------------------------ | -------------------------------------------------- |
| **User Guide**      | `apps/docs/content/docs/users/<section>/`        | UI workflows for using the Documenso web app       |
| **Developer Guide** | `apps/docs/content/docs/developers/<section>/`   | API reference, SDK guides, webhooks, embedding     |
| **Self-Hosting**    | `apps/docs/content/docs/self-hosting/<section>/` | Deployment, configuration, environment variables   |
| **Concept**         | `apps/docs/content/docs/concepts/`               | Cross-audience concepts (document lifecycle, etc.) |
| **Compliance**      | `apps/docs/content/docs/compliance/`             | Legal and regulatory documentation                 |

### Navigation (sidebar.ts)

`apps/docs/.vitepress/sidebar.ts` sets the navigation order, with one sidebar per audience section (`/docs/users/`, `/docs/developers/`, `/docs/self-hosting/`) and one for `/docs/` that holds the Guides and Resources groups. Add each new page there:

```ts
{
  text: 'Documents',
  link: '/docs/users/documents/',
  items: [
    { text: 'Upload Documents', link: '/docs/users/documents/upload' },
    { text: 'Add Recipients', link: '/docs/users/documents/add-recipients' },
  ],
}
```

Link to a folder's `index.md` with a trailing slash (`/docs/users/teams/`). `vitepress build` fails on dead links.

## Markdown File Format

### Frontmatter and title

Every page needs frontmatter, then the title as an `# H1` and the description as the first paragraph:

```md
---
title: Upload Documents
description: Upload documents to Documenso to prepare them for signing.
---

# Upload Documents

Upload documents to Documenso to prepare them for signing.
```

### VitePress Markdown

Use plain Markdown and VitePress built-ins. No imports, JSX or custom components.

Callouts (use sparingly for warnings, beta features, security):

```md
::: info
Informational note about behavior.
:::

::: warning
Warning about potential issues or breaking changes.
:::

::: danger
Critical warning about data loss or security.
:::
```

Steps (for sequential UI instructions). Keep the blank lines around the Markdown inside each `div`:

```md
<div class="steps">

<div class="step">

### Step title

Step description.

</div>

<div class="step">

### Next step

Next description.

</div>

</div>
```

Code groups (the same task in several tools or languages):

````md
::: code-group

```bash [cURL]
curl -X POST ...
```

```typescript [JavaScript]
const response = await fetch(...);
```

:::
````

Collapsible detail: `::: details Title` ... `:::`. When a container holds another container, give the outer one more colons (`::::`).

## Page Structure by Audience

### User Documentation

```md
---
title: Feature Name
description: Brief description for SEO and previews.
---

# Feature Name

Brief description for SEO and previews.

## Limitations

| Limitation        | Value    |
| ----------------- | -------- |
| Supported format  | PDF only |
| Maximum file size | 50MB     |

## How to Do the Thing

<div class="steps">

<div class="step">

### Navigate to the page

Open **Settings > Feature**.

</div>

<div class="step">

### Configure the setting

Fill in the required fields and click **Save**.

</div>

</div>

---

## See Also

- [Related Guide](/docs/users/related)
```

### Developer Documentation

````md
---
title: Documents API
description: Create, manage, and send documents for signing via the API.
---

# Documents API

Create, manage, and send documents for signing via the API.

::: warning
This guide may not reflect the latest endpoints. For an always up-to-date reference, see the
[OpenAPI Reference](https://openapi.documenso.com).
:::

## Overview

Brief description of the resource and what you can do with it.

## Resource Object

| Property | Type   | Description       |
| -------- | ------ | ----------------- |
| `id`     | string | Unique identifier |
| `status` | string | Current status    |

## Create a Resource

```typescript
const response = await fetch('https://app.documenso.com/api/v2/document', {
  method: 'POST',
  headers: {
    Authorization: 'Bearer YOUR_API_TOKEN',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    title: 'Service Agreement',
  }),
});
```
````

---

## See Also

- [Related Guide](/docs/developers/related)

````

### Self-Hosting Documentation

```md
---
title: Environment Variables
description: Complete reference for all environment variables used to configure Documenso.
---

# Environment Variables

Complete reference for all environment variables used to configure Documenso.

## Required Variables

| Variable           | Description                                      |
| ------------------ | ------------------------------------------------ |
| `NEXTAUTH_SECRET`  | Secret key for session encryption (min 32 chars)  |
| `DATABASE_URL`     | PostgreSQL connection URL                        |

---

## Optional Variables

| Variable       | Default | Description            |
| -------------- | ------- | ---------------------- |
| `PORT`         | `3000`  | Port the server runs on |

---

## See Also

- [Database Configuration](/docs/self-hosting/configuration/database)
````

## Documentation Audiences

Tailor content to the audience:

- **User docs**: Focus on UI workflows, bold UI elements (**Settings**, **Save**), use `>` for navigation paths (**Settings > Team > Members**), number sequential steps, no code required
- **Developer docs**: API/SDK examples, authentication, webhooks, code samples in TypeScript, link to OpenAPI reference
- **Self-hosting docs**: Deployment guides, environment variables, Docker/non-Docker approaches, system requirements, troubleshooting

## Guidelines

See [WRITING_STYLE.md](../../../WRITING_STYLE.md) for complete guidelines. Key points:

- **Tone**: Direct, second-person, no emojis, no excessive personality
- **Examples**: Progressive complexity, all must be valid TypeScript
- **Tables**: Use Sharp-style nested parameter tables for API docs
- **Callouts**: Use sparingly for warnings, beta features, security
- **Cross-references**: Link related docs, add "See Also" sections
- **Navigation**: Update `apps/docs/.vitepress/sidebar.ts` when adding new pages
- **Limitations**: Explicitly list what is NOT supported
- **Images**: Use `.webp` format, store in `apps/docs/content/public/`

## Process

1. **Identify the audience** - Users, Developers, or Self-Hosters?
2. **Explore the code** - Read source files to understand the feature
3. **Check existing docs** - Look in `apps/docs/content/docs/` for related pages
4. **Draft the structure** - Outline sections before writing
5. **Write content** - Fill in each section following audience-specific patterns
6. **Update navigation** - Add to `apps/docs/.vitepress/sidebar.ts` if creating a new page
7. **Add cross-references** - Link from related docs, add "See Also" section

## Begin

Analyze the conversation context to determine the documentation scope, read the relevant source code, and create comprehensive Markdown documentation in `apps/docs/content/docs/`.
