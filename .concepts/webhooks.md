# Webhooks

## Description

Signed requests that tell a team's endpoint about an event, following the Standard Webhooks specification.

It consists of a webhook per endpoint with a generated signing secret and a list of event types, three signature headers, and a body of `id`, `type`, `timestamp` and `data`.

An example of an event type would be:

"document.completed"

## Decisions

- Not keeping a second format. Every webhook sends the same signed body, and there is no `version` to choose.
- Not letting the sender choose the signing secret. Graffiti generates it and shows it once, when the webhook is created. No other route returns it.
- Not putting the external 2FA endpoint in the list of team webhooks. It is set up from the "External 2FA codes" card, and the team webhook routes cannot read, edit or delete it.
- Not offering `recipient.external_2fa_requested` in the event picker. Only one webhook per team may receive it.
- Not sending the document events while the request waits. They are queued as the `execute-webhook` job and retried with backoff; each attempt is signed again and keeps the event ID, so a receiver can drop a repeat.
- Not queueing the external 2FA event. It is sent while a person waits for the answer, with a short timeout and no retry.
- Not storing fields that hold a credential. The webhook logs keep each request with those fields replaced by `[redacted]`.
- Not resending a request whose stored body was redacted. The logs offer Resend only for document events, and a resend keeps the event ID.
- Not putting the numeric document ID in a payload. The document data names its envelope with `envelopeId`.
- Not putting a recipient's signing token in the external 2FA event. The document events still carry each recipient's `token`, as integrators use it to build signing links.
- Not storing more than 64 KB of a response body. A response that does not finish within the timeout is cut off too.
- Not sending to HTTP URLs. Hosts in `WEBHOOK_SSRF_BYPASS_HOSTS` are the exception, for self-hosters.
- Not following redirects. Only a 2xx response counts as delivered.
- Not changing a released event type in a breaking way. Fields can be added, and anything else needs a new event type.
- Not nesting event types deeper than `<resource>.<event>`. The event part uses underscores, as in `document.recipient_completed`, so a new event never needs a third level.
