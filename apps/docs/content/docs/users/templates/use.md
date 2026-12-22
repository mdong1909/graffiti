---
title: Use Templates
description: Create documents from your templates by filling in recipient details and optionally sending immediately.
---

# Use Templates

Create documents from your templates by filling in recipient details and optionally sending immediately.

## Create a Document from a Template

<div class="steps">

<div class="step">

### Open the template

Navigate to **Templates** in the sidebar and find the template you want to use. Click on the template to open its detail page, or click the three-dot menu and select **Use Template**.

![Templates page](/templates/documenso-template-page.webp)

</div>

<div class="step">

### Click use template

From the template detail page, click the **Use Template** button. A dialog opens where you configure the document.

![Using a template dialog](/templates/documenso-use-template.webp)

</div>

<div class="step">

### Fill in recipient details

For each recipient defined in the template, enter their:

- **Email** (required): The recipient's email address
- **Name** (optional): The recipient's display name

If the template has pre-filled recipient information, those fields appear with the existing values. You can modify them or leave them as-is.

</div>

<div class="step">

### Choose how to create the document

**Create as draft**

Creates the document without sending. You can review and edit it before sending. Leave the **Send document** checkbox unchecked.

**Create and send**

Creates the document and immediately sends it to recipients. Check the **Send document** checkbox to send immediately.

</div>

<div class="step">

### New document

Click **Create as draft** or **Create and send** depending on what you want to do. You are then redirected to the new document.

</div>

</div>

## Upload a Custom Document

You can replace the template's PDF with a different document when creating from a template. This keeps all the field positions and recipient settings but uses your uploaded file.

<div class="steps">

<div class="step">

In the Use Template dialog, check **Upload custom document**.

</div>

<div class="step">

Click **Upload** next to each document you want to replace and select a PDF from your computer.

</div>

<div class="step">

Complete the rest of the form and create the document.

</div>

</div>

::: info
The uploaded document must be a PDF. Field positions are preserved from the template, so the new
document should have a similar layout.
:::

## Sequential Signing

If the template uses sequential signing, recipients receive the document in order. The signing order displays next to each recipient in the dialog and cannot be changed when using the template.

To modify the signing order, edit the template itself before creating documents from it.

## Distribution Methods

How recipients receive the document depends on the template's distribution method:

| Distribution method | What happens                                                |
| ------------------- | ----------------------------------------------------------- |
| **Email**           | Recipients receive an email with a link to sign             |
| **None**            | No emails sent. You receive signing links to share manually |

When using a template with no email distribution and selecting **Create as pending**, you're redirected to the document page where signing links are displayed for you to copy and share.

## Template vs Document Differences

When you create a document from a template, the document becomes independent. Changes you make to the document don't affect the template, and changes to the template don't affect existing documents.

| What you can change | Template | Document created from template   |
| ------------------- | -------- | -------------------------------- |
| Recipients          | Yes      | Yes (before sending)             |
| Fields              | Yes      | Yes (before sending)             |
| PDF content         | Yes      | Only at creation (custom upload) |
| Settings            | Yes      | Yes (before sending)             |

Documents created from a template are tracked on the template's detail page under **Documents created from template**.

## Bulk Send

To create multiple documents from one template with different recipients, use bulk send:

<div class="steps">

<div class="step">

Go to the template detail page or templates list.

</div>

<div class="step">

Click the three-dot menu and select **Bulk send**.

</div>

<div class="step">

Upload a CSV file with recipient information. Each row creates a separate document.

</div>

</div>

This is useful for sending the same document to many people, such as offer letters or agreements.

---

## See Also

- [Create a Template](/docs/users/templates/create) - Build reusable templates from your documents
- [Direct Links](/docs/users/documents/direct-links) - Let recipients sign without knowing their email upfront
- [Send Documents](/docs/users/documents/send) - Sending options and email customization
