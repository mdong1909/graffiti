---
title: Document Visibility
description: Learn how to control the visibility of your team documents.
---

# Document Visibility

Learn how to control the visibility of your team documents.

## Overview

The default document visibility option allows you to control who can view and access the documents uploaded within a team.

This value can either be set in the [document preferences](/docs/users/teams/preferences/document), or when you [create the document](/docs/users/documents/send)

## Document Visibility Options

In **Default Document Visibility** (under document preferences), you can choose:

**Everyone**

All team members can access and view the document.

**Managers and above**

Only you, managers and admins can access and view the document.

**Admins only**

Only you and admins can access and view the document.

The default is Everyone. Change it in document preferences.

## How It Works

When you create a document, its visibility depends on your role and the team's default. Select your role:

**Member**

New documents use the team's default visibility. You cannot change the visibility in the document editor.

**Manager**

**If the default is "Everyone" or "Managers and above":** New documents use that setting. You can change it in the editor to "Everyone" or "Managers and above" (not "Admins only").

**If the default is "Admins only":** New documents are admins-only. You cannot change it.

**Admin**

New documents use the team's default. You can change the visibility to any option in the document editor.

You can change visibility at any time by editing the document and choosing a different option.

![A screenshot of the Documenso's document editor page where you can update the document visibility](/teams/document-visibility-settings.webp)

::: warning
Updating the default document visibility in the team's general preferences will not affect the
visibility of existing documents. You will need to update the visibility of each document
individually.
:::

## A Note on Document Access

The `document owner` (the user who created the document) always has access to the document, regardless of the document's visibility settings. This means that even if a document is set to "Admins only", the document owner can still view and edit the document.

The `recipient` (the user who receives the document for signature, approval, etc.) also has access to the document, regardless of the document's visibility settings. This means that even if a document is set to "Admins only", the recipient can still view and sign the document.

## Examples

Each example uses the same team: **Alice** (Admin), **Mark** (Manager), and three Members: **Mia**, **Sam**, and **Leo**. Select a visibility option to see who can access the document.

**Everyone**

Sam uploads a document and sets visibility to **Everyone**.

| Person | Role    | <span class="block text-left w-full">Can view it?</span> | Why                                    |
| ------ | ------- | :------------------------------------------------------: | -------------------------------------- |
| Alice  | Admin   |                            ✓                             | Everyone on the team can see it        |
| Mark   | Manager |                            ✓                             | Everyone on the team can see it        |
| Mia    | Member  |                            ✓                             | Everyone on the team can see it        |
| Sam    | Member  |                            ✓                             | He created it, and everyone can see it |
| Leo    | Member  |                            ✓                             | Everyone on the team can see it        |

**Managers and above**

Mark creates a document, sets visibility to **Managers and above**, and adds Mia as a recipient.

| Person | Role    | <span class="block text-left w-full">Can view it?</span> | Why                                            |
| ------ | ------- | :------------------------------------------------------: | ---------------------------------------------- |
| Alice  | Admin   |                            ✓                             | Admins can see "Managers and above" documents  |
| Mark   | Manager |                            ✓                             | He created it                                  |
| Mia    | Member  |                            ✓                             | She is a recipient, so her role doesn't matter |
| Sam    | Member  |                            –                             | Members can't see it, and he isn't a recipient |
| Leo    | Member  |                            –                             | Members can't see it, and he isn't a recipient |

**Admins only**

Mia creates a document and adds Leo as a recipient. The team's default visibility is **Admins only**.

| Person | Role    | <span class="block text-left w-full">Can view it?</span> | Why                                            |
| ------ | ------- | :------------------------------------------------------: | ---------------------------------------------- |
| Alice  | Admin   |                            ✓                             | Admins can see every document                  |
| Mark   | Manager |                            –                             | Managers can't see "Admins only" documents     |
| Mia    | Member  |                            ✓                             | She created it, so her role doesn't matter     |
| Sam    | Member  |                            –                             | Members can't see it, and he isn't a recipient |
| Leo    | Member  |                            ✓                             | He is a recipient, so his role doesn't matter  |

::: tip
**Need to send a private document?** Set document visibility to **Admins only**. Only you, assigned recipients, and team admins can access it.
:::

## See Also

- [Document Preferences](/docs/users/teams/preferences/document) - Configure default document settings
- [Team Members](/docs/users/teams/members) - Understand team member roles
- [Send Documents](/docs/users/documents/send) - Send documents for signing
