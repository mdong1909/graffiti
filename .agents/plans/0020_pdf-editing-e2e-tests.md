---
date: 2026-12-23
title: Fill the gaps in the PDF editing tests and drop the duplicates
status: audit done, no test changed yet
---

## Goal

The PDF editing tests catch a broken editor, and no two of them check the same thing.

**Done when** each of the six bugs under [What the tests miss](#what-the-tests-miss) makes a test fail, the gaps in steps 1 to 3 have tests, and the duplicates in step 4 are gone.

## Are the tests worse than Documenso's?

Mostly no. What remains works as well as Documenso's, and the biggest gaps came from Documenso. One check was lost along the way: that duplicating a document copies its contents.

Documenso's `packages/app-tests/e2e` at `1af802789` (2026-12-22) is identical to the commit graffiti forked from (`9ffe6f6dd`), so there is one baseline.

### What the tests catch

Measured on 2026-12-23 at `fe05a622f`, by adding bugs to throwaway copies of the app. The unmodified app passed all 115 tests in the run: the PDF editing specs plus nearby ones for signing and document actions.

| Deliberate bug                                     | Caught by                                                      |
| -------------------------------------------------- | -------------------------------------------------------------- |
| Duplicating a field does nothing                   | `envelope-fields`, `envelope-field-groups`                     |
| Changing a field's type does nothing               | `envelope-fields`                                              |
| Resizing a content isn't saved                     | `envelope-contents`, `envelope-content-images`                 |
| Replacing a PDF keeps fields on missing pages      | `envelope-replace-pdf`                                         |
| Replacing a PDF keeps contents on missing pages    | `envelope-replace-pdf-contents`, content pruning               |
| Fields and contents land 2pt off in the sealed PDF | Three visual regression specs, `insert-page-overlay` unit test |
| The signing page draws contents a second time      | `envelope-contents-inserted-on-send`                           |
| A dropped field lands 1% of the page off           | `envelope-fields`, `envelope-field-groups`, by missed clicks   |

### What the tests miss

With all six of these in the app at once, the same 115 tests and the unit tests in `apps/graffiti`, `shared`, `client` and `server` still passed.

| Deliberate bug                                 | Did Documenso test it?                                         |
| ---------------------------------------------- | -------------------------------------------------------------- |
| Moving or resizing a field isn't saved         | No                                                             |
| "Duplicate on all pages" does nothing          | No                                                             |
| "Change Recipient" does nothing                | No                                                             |
| The check for a password-protected PDF is gone | No                                                             |
| Form values aren't written into the PDF        | No. Its test says it can't verify the text                     |
| Duplicating a document leaves its contents out | **Yes**, in `api/v2/envelope-copy-contents`. Lost with the API |

### What changed since the fork

| Area                      | Documenso                                   | Graffiti                                                                                                     |
| ------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Fields                    | 6 tests, each on 4 editors                  | The same 6 on the one editor left                                                                            |
| Field groups              | 4 tests on 4 editors, 16 API tests          | The same 4. The API rules moved to `set-fields-for-document`, `field-groups` and `envelope-items` unit tests |
| Contents                  | 14 tests                                    | 9. The other 5 were for templates, embedding, and adding contents to a sent document                         |
| Files                     | 15 editor tests, 14 API tests               | 12. A sent document is now locked, checked by `sent-envelope-lock`                                           |
| Replacing a PDF           | 2 tests on 4 editors, 2 for contents        | The same 2, and the same 2                                                                                   |
| Contents saved by the API | 11 tests for ids, limits and the audit log  | `set-envelope-contents` unit tests. The limits went with plans                                               |
| Contents in embedding     | 21 API tests                                | Gone with embedding                                                                                          |
| Placeholders              | 9 editor tests, 7 API tests                 | None. #136 removed the feature, with its last 6 tests, after this audit                                      |
| Form flattening           | 11 tests                                    | 5. The other 6 used templates                                                                                |
| Alignment and overflow    | 3 visual regression tests                   | The same 3, with the same limits                                                                             |
| Contents on sending       | 5 sending tests, 5 on sealing and rendering | The same                                                                                                     |

Two things that could have hidden a weaker test, and didn't:

- **The reference images were regenerated** in #29, when the PDF renderer was replaced, and two again in #40 for the new email addresses. Six pages compared by eye with Documenso's have the same layout. They differ in line thickness and the email text.
- **Autosave waits** now watch the editor's `aria-busy` instead of sleeping 2.5s, and "Envelope updated" toasts became checks for the saved state. The database checks after them are unchanged.

CI is stricter than Documenso's about flakiness: 1 retry instead of 4.

## Steps

Each step is one PR.

### 1. Moving, resizing and the toolbar

Extend `envelope-editor-v2/envelope-fields.spec.ts`, reusing `getCanvasBox` and `getTransformerAnchorPosition` from `fixtures/contents.ts`:

- Drag a field, resize it, and check the saved position and size against where the pointer went. Dragging must leave the size unchanged.
- "Change Recipient" on two selected fields saves the new recipient.
- "Duplicate on all pages" on a three-page PDF saves one field per page at the same position.

### 2. PDFs that can't be used, and copied contents

Mostly unit tests, because they need no browser:

- `normalizePdf`: refuses bytes that aren't a PDF and a PDF that needs a password, with `INVALID_DOCUMENT_FILE`. Opens one with only an owner password.
- `insertFormValuesInPdf`: the filled values can be read back from the PDF.
- `duplicateEnvelope`: copies contents to the matching files, shares the image, leaves them out when asked, and logs them. This restores what Documenso checked.
- One Playwright test: dropping an invalid or oversized PDF shows why, and a failed replacement keeps the old file and its fields.

### 3. Several files, slow saves and the preview

- Put fields on two files, switch between them, delete one, and check that only the other file's fields remain.
- Edit a field while its first save is in flight, and after a failed save, as `envelope-content-autosave-race.spec.ts` does for contents.
- Open the preview of a draft and check that it draws the fields.

Later, if they prove worth it: dragging a line's ends, drawing a box to create an item, the overlap warning and AI field detection.

### 4. Remove and merge duplicates

Do this after steps 1 to 3, so coverage never dips. Then add the bugs from the first table again: each must still be caught.

Remove (about 38 test-seconds):

| Test                                                      | Covered by                                                |
| --------------------------------------------------------- | --------------------------------------------------------- |
| "add and persist signature/text fields"                   | The multi-recipient and all-10-types tests                |
| "replace PDF on an envelope item"                         | The out-of-bounds test, which replaces twice              |
| "resizing a content is pinned to the page bounds"         | The rotated resize test and `content-geometry` unit tests |
| "upload a content image from the canvas action bar"       | The upload dialog tests and image sizing unit tests       |
| "sending renders the contents into the pdf…"              | The seal and AES tests, which check pixels                |
| "contents are not rendered again on a completed document" | The sent-document test, which uses the same renderer      |

Merge (about 20 test-seconds):

- The three file edit dialog tests into one.
- The field and contents versions of the handle click test, and of the zoom test.
- The two tests that upload the same mislabelled GIF. Keep the retry and size checks.
- The five form flattening tests into two.

Tidy up:

- Move `updateExternalId` (in at least 8 specs) and `renderPdfToImage` (in 3) into `fixtures/`.
- Trim the overlap between the two field group signing specs, but keep the checks for clearing a group.
- Decide on the 4 remote signing (CSC) tests, which never run because CI signs locally.

## How to check a test catches its bug

Add the bug in a throwaway worktree with its own database (`pnpm run setup:worktree`), run the spec, and expect it to fail. Run one full copy at a time: three at once made even the unmodified app fail.
