---
title: Email
description: Learn how to set the email preferences for your team account.
---

# Email

Learn how to set the email preferences for your team account.

## Overview

Email preferences allow you to set the default settings when emailing documents to your recipients.

## Preferences

Each team has its own email preferences. To access them, navigate to the team's settings page and click the **Email** tab under the **Preferences** section.

| Setting                    | Description                                                                                                                         |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Default Email**          | The sender email address used when sending documents. Requires a verified [email domain](/docs/users/teams/email-domains).          |
| **Reply to email**         | Email address used in the "Reply To" field in outgoing emails. Leave blank to send without one.                                     |
| **Default Email Settings** | Controls which emails are sent to recipients during document signing (e.g. signing invitations, completion notifications).          |
| **Include Sender Details** | Whether signing invitations show the individual sender's name alongside the team name. See [sender details](#sender-details) below. |

### Sender Details

When **Include Sender Details** is set to **Yes**, signing invitations show the individual sender's name alongside the team name:

> "Example User" on behalf of "Example Team" has invited you to sign "document.pdf"

When it is set to **No**, signing invitations show only the team name:

> "Example Team" has invited you to sign "document.pdf"

If a [custom message](/docs/users/documents/send#message-optional) has been provided while configuring the document, it replaces the default body text, but the heading still follows this setting.

::: info
For documents sent with a team API token, the individual sender is the user who created the token.
:::

## See Also

- [Email Domains](/docs/users/teams/email-domains) - Send emails from your own domain
- [Document Preferences](/docs/users/teams/preferences/document) - Configure other document defaults
- [Send Documents](/docs/users/documents/send) - Customize emails when sending documents
