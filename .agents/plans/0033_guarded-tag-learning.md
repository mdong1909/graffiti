# Tag corrections and guarded learning

## 1. Correct from Files

Show Tags and Suggested tags in Details. Add, replace, remove, accept or dismiss in one
transaction. Resolve aliases before offering a new tag. Keep the existing editor for
description and multi-tag changes. Never interpret an untouched suggestion as a vote.
Save explicit changes automatically, with one-step undo for the last inline action.
Replacement counts as one removal and one addition. No learning switches or rule creation
in the correction flow. Other tools continue to use the same vocabulary and shell search.
A later rollout can reuse the editor on their records with separate evidence per tool.

## 2. Verify candidates and bound feedback

Run Gemma for content description, recurring pattern and candidate tags. Ask Clef Flash
independent questions about candidates, supported local tags, rules and overflow. No
Clairic, filenames or raw corrections in model prompts. Internally apply at 0.85 and
suggest at 0.50. Human choices take precedence. A matching enabled rule adds its tag.
Keep candidate, baseline, adjustment and result for comparison. No model retraining.

Each Void database keeps its own evidence. Count current human choices only, excluding
bids, trash, self, replaced samples and unidentified legacy votes. Match content patterns,
deduplicate sampled content and cap repeated reviews by one person in one day. Each
reviewer has equal weight with recency decay. Require 3 distinct samples, 2 reviewers
and 80% agreement. Cap the shift at 10 points. Suspend a pattern when repeated human
outcomes show the shift worsens baseline decisions. Undo retracts the vote. Never
promote an automatic prediction to training data. A future bulk editor must submit one
batch identity and count a batch once, including retries across days.

Suggest a recurring Gemma pattern only after 5 distinct supporting samples, 2 reviewers,
2 days and 90% agreement. Admins review supporting records and explicitly approve or
dismiss in Estate settings. Recheck eligibility on write. Never activate a suggestion on
upload. Manual rules and changes to rule state also require estate.manage. No backfill
of historical predictions when approving a suggestion.

## Maybe — phases 3 and 4

Phases 1 and 2 are live. Both ideas below are unscheduled. Revisit them only if
real-world corrections show recurring accuracy problems. If tags are accurate enough
in daily use, stop at phase 2.

### 3. Measure

Compare baseline and adjusted decisions against subsequent corrections per estate and tag.
Track added tag removals and accepted and dismissed suggestions separately. Ignoring a
suggestion is neutral. Show sample size and avoid claiming accuracy from unreviewed files.
Calibrate on held-out data before relaxing any threshold.

### 4. Expand administration

Add historical dry runs for arbitrary rule wording, full version rollback and explicit
reprocessing. Evaluate more sophisticated retrieval only if measured results justify it.
Keep approval records and explicit settings separate from reversible learning evidence.

## Verification and release

Test independent scores, no feedback loops, isolation, contradictory reviewers, undo,
duplicates, drift, admin access, stale proposals and reloads. Apply additive migrations
through CI. Roll back code without deleting human decisions. No external trials on
private documents or automatic reprocessing of existing files.
