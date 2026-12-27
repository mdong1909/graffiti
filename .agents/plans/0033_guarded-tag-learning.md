# How Graffiti learns from file tags

**Goal.** A condo manager should be able to find a policy by searching for
`Insurance` in the shell, even if the PDF has an unfamiliar name. If staff keep
correcting the same mistake, Graffiti should use those corrections to improve
future uploads for that condo. Only an estate admin can turn a pattern into a
filing rule.

| Phase                            | Question it answers                                                  | Status             |
| -------------------------------- | -------------------------------------------------------------------- | ------------------ |
| 1. Correct a file                | How do I fix a tag while looking at the document?                    | Live in Files      |
| 2. Learn from corrections        | When should that edit affect another upload?                         | Live in Files      |
| 3. Check accuracy                | Are the adjustments saving people work or creating more corrections? | Maybe, unscheduled |
| 4. Test and reverse rule changes | Can an admin see what a rule would affect before changing it?        | Maybe, unscheduled |

**Decision for now.** Stop at phase 2. Watch for recurring mistakes during normal
use. If staff can reliably find files and rarely have to correct the same mistake
twice, there is no further work planned. Each optional phase needs a separate
decision.

## Phase 1 — Correct a file while reviewing it

A manager opens a PDF called `ER Policy 2026.pdf`. The document describes
insurance coverage, but Graffiti has applied `Finance` and suggested `Insurance`.
The manager can fix the file without leaving **Files → Details**.

1. **Tags** shows what is filed today. Remove `Finance` if it does not belong.
   To fix a wrong tag in one action, replace it with the right one.
2. **Suggested tags** shows possibilities. Accept `Insurance` to apply it or
   dismiss it if it is wrong. Leaving a suggestion alone says nothing about
   whether it is correct.
3. If the right tag is missing, search the condo's tags in the picker. The picker
   checks alternate names before offering to create a tag. Use the full editor
   for several changes or to edit the description.
4. Changes save immediately in the inline editor. **Undo** reverses the last
   inline edit and restores the previous feedback for that file.

The corrected file can now be found by its applied tag through shell search.
The manager sees no confidence scores and has no learning switch to manage.
Their choice takes precedence on this file. One correction alone cannot change
how the condo files future uploads.

## Phase 2 — Learn from repeated corrections within one condo

### What happens on the next upload?

Suppose another staff member uploads a similar policy under a completely
different filename. Gemma reads the document sample, writes a description,
identifies a recurring content pattern and proposes tags. Clef Flash checks
the content independently, including possible missing tags and applicable
filing rules. Neither model receives filenames or a list of users' corrections.

Graffiti then checks the condo's own Void database for human decisions on
similar content. Learning here means adjusting the score for a particular tag
on a similar document. The models themselves are never retrained. The other
tools share the tag vocabulary and shell search. This feedback process covers
Files only and does not pool decisions across condos.

For example, suppose `Insurance` starts at 0.79. It would appear as a suggestion.
If enough independent corrections support it, an adjustment of +0.08 would
bring it to 0.87 and apply it automatically. These numbers illustrate the
decision, not a measured improvement. Scores of 0.85 or above apply a tag,
0.50 to below 0.85 suggest it, and lower scores stay hidden.

### What stops a mistake from spreading?

| Risk                                                 | Safeguard                                                                                                                                                           |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One person repeatedly adds the wrong tag             | Require at least three distinct samples and two reviewers. Count at most one decision per reviewer per day for the same pattern and tag.                            |
| One prolific reviewer outweighs everyone else        | Require 80% agreement both across samples and after giving each reviewer equal influence. This applies to raising and lowering scores.                              |
| Copies or automatic predictions reinforce themselves | Count matching content fingerprints once. Use current explicit human decisions only. Exclude the file being tagged, trashed files and tender bids.                  |
| Similar words in unrelated files trigger a change    | Compare content patterns. Require at least three shared words of four or more letters and at least 55% overlap across the combined set of words.                    |
| Old habits persist after practices change            | Consider up to the latest 500 eligible decisions. Halve the weight of a decision every 60 days and exclude it after 180 days.                                       |
| Learning makes results worse                         | Limit changes to ±0.10. Suspend the adjustment when it has changed the automatic filing decision incorrectly at least twice and caused more mistakes than it fixed. |

Adding or accepting a tag supports it. Removing or dismissing it counts against
it. Replacing a tag does both. Every explicit edit saves, even when the file
lacks the content pattern, fingerprint or reviewer information required to
influence other files. If bulk editing is introduced later, count each batch
once, including retries on different days.

### How does a filing rule get created?

A score adjustment can make a tag more likely. An enabled filing rule directs
Graffiti to apply the tag when the document matches. That stronger action
requires an admin decision.

1. Graffiti looks for a recurring description from Gemma among the documents
   people tagged. For example, several policies might share the pattern
   “insurance schedule listing insured premises and coverage limits.”
2. A proposal needs at least five distinct supporting samples, two reviewers,
   two days and 90% agreement under both agreement checks. A suspended pattern
   cannot qualify. Graffiti skips duplicate and previously reviewed proposals.
3. In **Estate settings → Tags → Suggested filing rules**, an admin reviews the
   pattern, proposed tag, counts and up to five example filenames. Check whether
   the wording would also catch unrelated documents, such as a broker's quote.
4. **Approve** adds the rule for future matching uploads. **Dismiss** leaves the
   rules unchanged. Doing nothing leaves the proposal inactive. The server
   checks permissions and rechecks the evidence before saving the decision.

Approval leaves existing files untouched. Manual rule changes also require
estate management permission. No document type, including a monthly invoice,
gets a built-in exception.

## Maybe — phase 3. Check whether learning improves accuracy

**Revisit if** staff repeatedly remove automatic tags or keep adding a tag
that Graffiti misses, and it is unclear whether learning is helping.

Use the original score and adjusted result saved at upload to compare what
Graffiti would have done with and without learning. For each condo and tag,
show how often the adjustment helped, hurt or made no difference on files
people subsequently reviewed. Show sample counts and separate removals of
applied tags from accepted and dismissed suggestions. An ignored suggestion
provides no evidence.

For example, if learning caused ten policies to receive an automatic tag and
users removed it on two, the other eight are still unknown until reviewed.
Reporting 80% accuracy would be misleading. Check any proposed threshold
change on a separate set of reviewed files before adopting it.

**Decision this would support.** Keep the current limits, tighten them for
a recurring error, or investigate whether the model misses relevant content
before learning has a chance to help.

## Maybe — phase 4. Preview and reverse filing rules

**Revisit if** recurring mistakes come from approved rules that match too
broadly, or admins cannot safely predict the effect of changing a rule.
This can be considered independently of phase 3.

Let an admin try draft wording against existing files without writing changes.
For the insurance example, the preview should show which policies would gain
the tag and which quotes would also match. The admin could narrow the wording,
compare the results and then decide whether to approve it.

Keep a history of rule versions and approvals so an admin can restore an
earlier version. Make reprocessing older files a separate explicit action.
Preserve human corrections when reverting a rule. Consider more advanced
retrieval only if reviewed examples show that finding similar documents is
the limiting factor.

**Decision this would support.** Approve a narrower rule, restore an earlier
version or leave the current rule alone. If existing approval and dismissal
controls are sufficient, skip this phase.

## Verification

The first two phases shipped together in [PR #101](https://github.com/mdong1909/graffiti/pull/101).
Regression coverage should protect inline editing and undo, condo isolation,
duplicate and conflicting feedback, suspension of harmful adjustments,
admin permissions, stale proposals and persistence after reload. These tests
verify the controls. They do not establish accuracy on real condo documents.
