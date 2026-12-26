---
date: 2026-12-24
title: Cut signing down to what the estate needs
status: done
---

## Goal

Signing still carries most of the options it was forked with. The owner went through every feature beside Google's eSignature and chose what stays. Afterwards, sending a contract is: one PDF, signers in order, a few kinds of field, a message, send.

## Owner decisions (2026-12-24)

Don't reopen these without the owner.

**Stays**

- One PDF per contract, and duplicating a contract. No screen replaces a draft's PDF any more: start again from the new file.
- Fields: signature, initials, name, email, date, text and checkbox. A checkbox can be marked with an X or a check mark. A field can be required, and has a font size.
- Several signers, the signing order, and several signers in one step. CC, default recipients, and replacing a signer who left.
- A custom message, sending without email by copying links, resending, cancelling, status and history.
- Bulk download, cancel and delete.
- Typing, drawing or uploading a signature. Refusing to sign.
- Council members confirming with a password or passkey, and the extra access checks (account, two-factor).
- The seal, and one combined page with the certificate, the history and the QR code.
- Remote signing (CSC, for AES and QES).

**Becomes fixed, with no setting**

- Reminders and expiry each follow one schedule: the first reminder after 3 days, then one every 7 days, and links expire after 30 days.
- Refusing is always allowed, and every way of signing is always offered.
- Every email is always sent, except on a contract sent without email.

**Goes**

- Several PDFs in one contract.
- Finding fields and recipients with AI.
- Adding text, lines, shapes, highlights and images to a PDF.
- Number, radio and dropdown fields, linked field groups, read-only and prefilled fields, alignment, spacing, overflow and character limits.
- The viewer role, and a signer naming the next one.
- Links attached to a contract, the external ID, and the redirect after signing.
- The custom subject, message variables and reply-to address.
- The signing card for social media, and reporting a sender.
- What nothing uses any more: templates, signing folders, free signature, the document language and direct-link emails.

## Conflicts with other plans and pull requests

- [`0021_merge-files-and-esignature.md`](0021_merge-files-and-esignature.md) lets several files be sent together as one request. One PDF per contract drops that.
- [mdong1909/graffiti#139](https://github.com/mdong1909/graffiti/pull/139) removed the screens for duplicating a contract and for replacing a signer who left, and has merged. Both stay in the product, so step 2 brought them back.
- 0021's step 6 has already removed signing's folders.

## Steps

Each is one pull request with its tests, and the app works after every one.

1. **AI detection.** The routes, dialogs, prompts, rate limit and the estate's AI setting.
2. **Small extras.** Bring back the screens for duplicating a contract and replacing a signer. Remove what is left of the signing card, reporting a sender, attached links, the external ID of a contract and the redirect. A field keeps its external ID until step 5, where the rest of its advanced form goes.
3. **Fixed settings.** Reminders, expiry, emails, refusing, ways of signing, subject and reply-to.
4. **Recipients.** The viewer role and naming the next signer.
5. **Fields.** Number, radio, dropdown, groups, external IDs and the styling options go. The checkbox gets its X or check mark.
6. **Page contents.** Text, lines, shapes, highlights and images.
7. **One PDF per contract**, and one combined certificate page.
8. **Leftovers.** Templates, free signature, language and direct-link emails.
