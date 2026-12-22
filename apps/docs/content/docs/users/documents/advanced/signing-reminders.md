---
title: Signing Reminders
description: Automatically email recipients who have not yet signed on a configurable schedule.
---

# Signing Reminders

Automatically email recipients who have not yet signed on a configurable schedule.

## Overview

Signing reminders automatically email recipients who have not completed their signing. You configure when the first reminder goes out and how often it repeats — Documenso handles the rest until the recipient signs or the document leaves a pending state.

This is useful when:

- You want recipients nudged without having to track them down manually
- A deadline is approaching and you want to escalate gradually
- You send a high volume of documents and cannot chase each one

Reminders are tracked **per recipient**, not per document. Each unsigned recipient is on their own schedule based on when they were emailed.

This is different from the **Resend** action covered in [Send Documents](/docs/users/documents/send), which is a one-off manual nudge. Reminders are scheduled and recurring.

## Default Behaviour

Every team starts with reminders **enabled**:

- First reminder sent **5 days** after the recipient is emailed
- Repeats **every 2 days** until the recipient signs

You can change this default for the team, or override it per document.

## Settings Levels

Reminders are set at two levels: **Team → Document**. The document setting overrides the team default.

**Team**

Sets the default for documents created within this team. Options are **Enabled** (set when the first reminder fires and how often it repeats) or **No reminders**.

To configure, navigate to **Team Settings > Preferences > Document** and find **Default Signing Reminders**.

**Document**

Overrides the team default for a single document. Options are **Enabled** or **No reminders**.

If you do not change reminders when editing a document, the team default applies.

## Set Reminders for a Document

<div class="steps">

<div class="step">

### Open the document settings

In the document editor, open the **Settings** dialog and go to the **Reminders** tab.

</div>

<div class="step">

### Choose a mode

- **Enabled** — Documenso sends reminders on the schedule you configure below
- **No reminders** — no automatic reminders for this document

If you leave it unchanged, the team default applies.

</div>

<div class="step">

### Configure the schedule

When **Enabled**, set:

- **Send first reminder after** — a number and unit (days, weeks, or months) measured from when the recipient is first emailed
- **Then repeat every** — either **Custom interval** (a number and unit) or **Don't repeat** (only one reminder is ever sent)

</div>

<div class="step">

### Send the document

The first reminder is scheduled when the recipient receives the initial signing email. Subsequent reminders are scheduled from the time the previous reminder was sent.

</div>

</div>

::: info
Editing reminder settings on a document that is already pending recalculates the next reminder for
every unsigned recipient immediately.
:::

## Set a Default Reminder Schedule

<div class="steps">

<div class="step">

### Navigate to document preferences

Go to **Team Settings > Preferences > Document**.

</div>

<div class="step">

### Configure the default

Find **Default Signing Reminders** and choose:

- **Enabled** — set the first-reminder delay and repeat interval
- **No reminders** — disable reminders by default

</div>

<div class="step">

### Save

Click **Save** to apply. New documents created after this change use the updated default. Documents already in flight are unaffected unless you edit their reminder settings directly.

</div>

</div>

## What Happens When a Reminder Fires

When a recipient's next reminder time arrives:

1. Documenso sends the reminder email — same template as the original signing request, but the subject and preview are prefixed with **"Reminder:"**.
2. An audit log entry is created for the recipient (an `EMAIL_SENT` entry of type `REMINDER`).
3. The `document.reminder.sent` webhook fires. See [webhook events](/docs/developers/webhooks/events).
4. The next reminder is scheduled based on **Then repeat every**, or no further reminder is scheduled if you chose **Don't repeat**.

Reminders stop automatically when the recipient signs, declines, the recipient's signing deadline passes, or the document leaves the pending state (completed, rejected, or deleted).

## When Reminders Are Skipped

A configured reminder will not be sent in the following cases:

- The recipient is a **CC** — CCs are notified once and never reminded
- The recipient's **signing deadline has passed** — see [Recipient Expiration](/docs/users/documents/advanced/recipient-expiration). Resending the document refreshes the deadline and resumes reminders.
- The document uses **manual link distribution** — Documenso never emails recipients for these documents
- The envelope's email settings have **signing request emails disabled**
- The recipient has not yet been emailed (for example, an unreached step in a sequential workflow)

::: info
Reminders stop automatically **30 days after the recipient was first emailed**, regardless of the
repeat interval. This hard cap prevents runaway reminder chains for recipients who never sign and
have no expiration set. If you need a different stop condition, set a shorter repeat interval,
use **Don't repeat**, or configure [recipient expiration](/docs/users/documents/advanced/recipient-expiration).
:::

::: warning
A recipient receives a **maximum of 5 automated reminders**, regardless of the repeat interval or
the 30-day window. This limit is not configurable per team or document. Manually
**resending** the document to the recipient resets the count and re-arms reminders.

Factor this in when choosing a repeat interval — for example, a daily interval stops after 5
days, whereas the default **every 2 days** covers roughly 1.5 weeks.
:::

::: info
Reminders are dispatched by a background sweep that runs every 15 minutes, so the actual send time
may be up to ~15 minutes after the scheduled time.
:::

## Reminder Options Reference

| Setting                       | Options                                                | Notes                                                                                                                     |
| ----------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| **Mode**                      | Enabled / No reminders                                 | A document left unchanged uses the team default                                                                           |
| **Send first reminder after** | 1+ days, weeks, or months                              | Measured from when the recipient receives the initial signing email. Reminders past 30 days from that moment are skipped. |
| **Then repeat every**         | Custom interval (1+ days/weeks/months) or Don't repeat | Custom interval keeps reminding until the recipient signs, 5 reminders have been sent, or the 30-day cap is reached       |

The team default out of the box is **first reminder after 5 days, repeating every 2 days**, which falls well inside the 30-day cap and uses the full 5-reminder allowance.

---

## See Also

- [Send Documents](/docs/users/documents/send) - Send documents and trigger a one-off resend
- [Recipient Expiration](/docs/users/documents/advanced/recipient-expiration) - Set a hard signing deadline
- [Document Preferences](/docs/users/teams/preferences/document) - Configure default document settings
- [Webhook Events](/docs/developers/webhooks/events) - Subscribe to `document.reminder.sent`
