---
title: API Reference
description: Complete reference for the Documenso REST API.
---

# API Reference

Complete reference for the Documenso REST API.

::: danger
**Documents and templates are being deprecated and replaced by envelopes.** [Read the migration guide here.](/docs/developers/api/migrate-to-envelopes)
:::

::: warning
The guides below cover common API patterns but may not reflect the latest endpoints or parameters.
For an always up-to-date reference, see the [OpenAPI Reference](https://openapi.documenso.com).
:::

## Base URL

```
https://app.documenso.com/api/v2
```

For self-hosted instances, replace with your instance URL.

---

## Authentication

All requests require an API key in the `Authorization` header:

```
Authorization: api_xxxxxxxxxxxxxxxx
```

::: info
See [Authentication](/docs/developers/getting-started/authentication) for details.
:::

---

## Endpoints

- [Documents](/docs/developers/api/documents): Create, retrieve, update, and delete documents.
- [Recipients](/docs/developers/api/recipients): Manage document recipients and signers.
- [Fields](/docs/developers/api/fields): Add and configure signature fields.
- [Templates](/docs/developers/api/templates): Work with document templates.
- [Team-scoped access](/docs/developers/api/teams): Use team-scoped API tokens with envelope endpoints.

---

## See Also

- [First API Call](/docs/developers/getting-started/first-api-call) - Quick start example
- [Webhooks](/docs/developers/webhooks/) - Get notified about document events
