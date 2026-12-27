# Learn how each estate files its documents

## Boundary and rollout

Follow 0030. Install the same additive migration in each estate's own Void app.
The existing workflow runs with that app's Postgres, storage and AI bindings.
Keep estate checks on every relationship. Never select a database from a job
argument, pool examples between apps, or send a training set to an admin app.
Ship no customer examples. No bulk changes to records on migration.

## Implementation order

1. Extend Category with editable content rules. Reuse FileCategory decisions
   as positive and negative examples, with explicit consent to remember and a
   way to keep an edit local. Store an abstract document pattern for the current
   upload. Exclude bids, trash, superseded examples and machine decisions.
2. Read the bounded text and scanned pages already captured during upload.
   Ask Gemma for a reusable description of the layout and purpose, policy
   parties and dates. Treat documents as untrusted evidence. Omit filenames.
   Leave ordinary classification working if extraction fails.
3. Apply human choices first, then estate rules, then defaults and Clef's
   classification informed by a bounded set of estate examples. Recognize
   monthly consolidated invoice submissions as Finance even when the pages
   list unrelated maintenance work. Permit estates to override this default.
   Check version and rule freshness before writing. Record why a rule fired.
4. Distinguish a policy issuer from a broker, the insured and competing quotes.
   Confirm roles against the sample before linking. Resolve UENs, names and
   aliases under the vendor lock. Avoid uncertain matches, archived records
   and automatic merges. Preserve manual edits and expose review in Details.
5. Manage instructions in Estate settings alongside each category. Offer
   “remember” in the category editor, show an editable reusable description
   and allow existing documents to be checked again explicitly.
6. Exercise the full path in PGlite with injected model replies, including
   isolation, misleading titles, scans, rejections, replacements, vendor
   conflicts, retries and access checks. Verify controls in browser tests.
   Before rollout evaluate on held-out months per estate, counting incorrect
   automatic filings, missed matches and incorrect vendor links separately.
   Keep examples and measurements in the originating app.

## How learning works

Inference uses current instructions and confirmed examples on the next upload.
No model weights change. Disabling a rule stops its future application.
Removing consent or trashing an example removes it from future prompts.
Rechecking a file must never quietly opt it into learning or undo a correction.
