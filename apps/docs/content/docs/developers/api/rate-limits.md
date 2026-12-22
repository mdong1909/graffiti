---
title: Rate Limits
description: Learn about the rate limits for the Documenso Public API.
---

# Rate Limits

Learn about the rate limits for the Documenso Public API.

## Overview

Documenso enforces rate limits on all API endpoints to ensure service stability.

## HTTP Rate Limits

The rate limit applies to:

- `/api/v2/*`
- `/api/v2-beta/*`

**Limit:** 1000 requests per minute per IP address
**Response:** 429 Too Many Requests

### Global per-IP 429 Response

```json
{
  "error": "Too many requests, please try again later."
}
```

### Rate Limit Headers

Responses from `/api/v2/*` and `/api/v2-beta/*` include these headers. The only
exception is CORS preflight (`OPTIONS`) requests, which are answered before the rate limiter runs
and carry no rate limit headers:

| Header                  | Description                                                            |
| ----------------------- | ---------------------------------------------------------------------- |
| `X-RateLimit-Limit`     | Maximum requests allowed in the current global window                  |
| `X-RateLimit-Remaining` | Requests remaining in the current global window                        |
| `X-RateLimit-Reset`     | End of the current global window, as a Unix epoch timestamp in seconds |

A 429 response from a windowed limiter also includes `Retry-After`, in seconds, with a minimum
value of `1`. The global API limit uses fixed, epoch-aligned one-minute buckets, so the actual wait
until the next window is between 1 and 60 seconds. Honor `Retry-After` exactly instead of sleeping
for a fixed 60 seconds. See the [Retry-After handling example](/docs/developers/examples/common-workflows#error-handling-patterns).

## Error Codes

| Code                | Status | Description                  |
| ------------------- | ------ | ---------------------------- |
| `TOO_MANY_REQUESTS` | 429    | Global per-IP limit exceeded |

---

## See Also

- [Authentication](/docs/developers/getting-started/authentication) - API authentication guide
- [API Versioning](/docs/developers/api/versioning) - API version management
- [First API Call](/docs/developers/getting-started/first-api-call) - Getting started with the API
