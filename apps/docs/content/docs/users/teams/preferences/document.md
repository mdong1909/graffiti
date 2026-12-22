---
title: Document
description: Set the default settings for new documents and templates in your team.
---

# Document

Set the default settings for new documents and templates in your team.

## Overview

Document preferences allow you to set the default settings when creating new documents and templates.

For example, you can set the default date format for documents sent by the team, or set the allowed signature types.

## Preferences

Each team has its own document preferences. To access them, navigate to the team's settings page and click the **Document** tab under the **Preferences** section.

| Setting                             | Description                                                                                                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Default Document Visibility**     | Default visibility for documents created by team members. See [document visibility](/docs/users/documents/advanced/document-visibility).                                                    |
| **Default Date Format**             | Date format used for date fields and signing.                                                                                                                                               |
| **Default Time Zone**               | Timezone used for date fields and signing.                                                                                                                                                  |
| **Default Signature Settings**      | Which signature types (typed, drawn, uploaded) recipients can use when signing.                                                                                                             |
| **Include the Signing Certificate** | Whether the signing certificate is embedded in signed PDFs. The certificate is always available separately from the logs page.                                                              |
| **Include the Audit Logs**          | Whether the audit logs are embedded in the document when downloaded. The audit logs are always available separately from the logs page.                                                     |
| **Default Recipients**              | Recipients that are automatically added to new documents. Can be overridden per document.                                                                                                   |
| **Default Envelope Expiration**     | How long recipients have to sign before the signing link expires. See [recipient expiration](/docs/users/documents/advanced/recipient-expiration).                                          |
| **Default Signing Reminders**       | When and how often to email recipients who have not yet signed. See [signing reminders](/docs/users/documents/advanced/signing-reminders).                                                  |
| **Delegate Document Ownership**     | By default, documents created with a team API token are owned by the user who created the token. Enable this setting to let supported API requests assign ownership to another team member. |
| **Allow Document Rejection**        | By default, recipients can reject documents from the signing page. Changes to this preference apply only to new documents and templates.                                                    |
| **AI Features**                     | Enable AI-powered features such as automatic recipient detection. Only shown if AI features are configured on the instance.                                                                 |

To override the visibility, allowed signature types, or rejection setting for one document, open **Document Settings** in the editor.

## See Also

- [Document Visibility](/docs/users/documents/advanced/document-visibility) - Control who can access documents
- [Email Preferences](/docs/users/teams/preferences/email) - Configure email notification settings
- [Send Documents](/docs/users/documents/send) - Send documents for signing
