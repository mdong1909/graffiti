---
title: Add Fields
description: Place signature, text, date, and other fields on your document.
---

# Add Fields

Place signature, text, date, and other fields on your document.

## Overview

Fields are placeholders that recipients fill in when signing your document. You drag fields from the palette onto your document, position them where you want information collected, and assign them to specific recipients.

![Document fields panel showing available field types](/document-signing/documenso-document-fields.webp)

## Add a Field to Your Document

<div class="steps">

<div class="step">

### Select a recipient

In the document editor, select the recipient you want to assign fields to from the recipient list in the sidebar. The selected recipient's color highlights which fields belong to them.

</div>

<div class="step">

### Drag a field onto the document

Click and drag a field type from the field palette onto your document. Available field types include:

**Signature**

Captures the recipient's legally binding signature

**Initials**

Abbreviated signature for acknowledging pages or clauses

**Name**

Recipient's full name (auto-filled when available)

**Email**

Recipient's email address (auto-filled)

**Date**

Date the field was completed (auto-filled)

**Text**

Free-form text input

**Number**

Numeric input with optional validation

**Checkbox**

Multiple selections from options

**Radio**

Single selection from options

**Dropdown**

Single selection from a menu

</div>

<div class="step">

### Position the field

Drop the field where you want it on the document. You can drag it to reposition after placing.

</div>

</div>

::: info
Each signer must have at least one Signature field assigned to them. The document cannot be sent
without this.
:::

## Assign Fields to Recipients

Fields are color-coded by recipient. To change which recipient a field belongs to:

<div class="steps">

<div class="step">

### Select the field

Click on the field to select it.

</div>

<div class="step">

### Change the recipient

In the field properties panel, change the **Recipient** dropdown.

</div>

<div class="step">

### Confirm the assignment

The field color updates to match the new recipient.

</div>

</div>

When you have multiple recipients, make sure each one has the appropriate fields assigned:

- **Signers** need at least one Signature field
- **Approvers** can have fields but don't require them
- **Viewers** cannot have fields assigned
- **Assistants** can pre-fill fields for other recipients

## Position and Resize Fields

### Moving Fields

Click and drag any field to reposition it on the document. Fields snap to help with alignment.

### Resizing Fields

Click a field to select it, then drag the corner handles to resize. This is useful for:

- Making signature fields larger for handwritten signatures
- Expanding text fields to accommodate longer input
- Fitting fields into existing form areas on your PDF

### Multi-Page Documents

Navigate between pages using the page controls. Fields placed on a page stay on that page. You can place fields on any page of your document.

## Configure Field Properties

Click on any field to open its properties panel. Available options vary by field type.

### Common Properties

| Property  | Description                                                   |
| --------- | ------------------------------------------------------------- |
| Required  | Recipient must complete this field to finish signing          |
| Read-only | Lock the field with a pre-filled value that cannot be changed |
| Label     | Text displayed above the field                                |
| Font size | Size of text in the field (8-96px)                            |

### Text Field Properties

| Property        | Description                                |
| --------------- | ------------------------------------------ |
| Placeholder     | Hint text shown when the field is empty    |
| Default value   | Pre-filled text that recipients can modify |
| Character limit | Maximum characters allowed                 |
| Text alignment  | Left, center, or right                     |

### Number Field Properties

| Property      | Description                   |
| ------------- | ----------------------------- |
| Minimum value | Lowest allowed number         |
| Maximum value | Highest allowed number        |
| Number format | Display format for the number |

### Selection Field Properties (Checkbox, Radio, Dropdown)

| Property          | Description                                         |
| ----------------- | --------------------------------------------------- |
| Options           | List of selectable values                           |
| Default selection | Pre-selected option(s)                              |
| Direction         | Vertical or horizontal layout (Checkbox/Radio only) |

![Dropdown field in the document editor](/document-signing/dropdown-field-document-editor-view.webp)

For detailed information on all field types, see [Field Types](/docs/concepts/field-types).

## Common Field Patterns

### Signature Block

A typical signature block includes the following fields:

1. **Signature**: Where the recipient signs
2. **Name**: Prints their full name below
3. **Date**: Records when they signed

![Signature field in the document editor](/document-signing/signature-field-document-editor-view.webp)

Place these fields together at the bottom of your document or wherever signature lines appear.

### Terms Acceptance

For documents requiring explicit agreement to terms:

<div class="steps">

<div class="step">

### Add a Checkbox field

Add a **Checkbox** field with options like "I agree to the terms and conditions".

</div>

<div class="step">

### Mark as required

Mark the field as **Required**.

</div>

<div class="step">

### Place near the terms

Place it near the terms text.

</div>

</div>

### Information Collection

When gathering additional information from signers:

<div class="steps">

<div class="step">

### Add Text fields

Add **Text** fields for addresses, job titles, or company names.

</div>

<div class="step">

### Add Number fields

Use **Number** fields for quantities, IDs, or phone numbers.

</div>

<div class="step">

### Add Dropdown fields

Use **Dropdown** fields for selections like country or department.

</div>

<div class="step">

### Set placeholders

Set **Placeholder** text to guide what information you need.

</div>

</div>

### Multiple Signers

When you have multiple people signing the same document:

<div class="steps">

<div class="step">

### Create signature blocks per signer

Create separate signature blocks for each signer.

</div>

<div class="step">

### Assign fields to recipients

Assign each block's fields to the correct recipient.

</div>

<div class="step">

### Verify with color coding

Use the recipient color coding to verify assignments.

</div>

<div class="step">

### Optional: enable signing order

Consider enabling signing order if signers should sign in sequence.

</div>

</div>

### Repeated Information

When the same detail appears in several places, such as a company name, link the fields with a [field group](/docs/users/documents/advanced/field-groups). The recipient fills it in once and every linked field updates.

## Edit or Delete Fields

**Edit**

Click on any field to select it and open its properties panel. Make your changes and they save automatically.

**Delete**

Select the field and press **Delete** or **Backspace** on your keyboard. Alternatively, click the delete icon in the field properties panel.

**Duplicate**

Select a field and copy it (**Ctrl+C** or **Cmd+C**), then paste (**Ctrl+V** or **Cmd+V**) to create a duplicate. This is useful when you need multiple similar fields.

---

## See Also

- [Send Documents](/docs/users/documents/send) - Send for signing and start collecting signatures
- [Field Groups](/docs/users/documents/advanced/field-groups) - Link fields so they act as one
- [Create Templates](/docs/users/templates/create) - Save this field layout as a reusable template
- [Field Types](/docs/concepts/field-types) - Detailed configuration options for all field types
