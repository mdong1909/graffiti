# Shared estate tags and shell search

Find a record by subject even if its filename is meaningless. The shell is the only
search entry point. Use ordinary text and database matching with no inference per search.

## Phase 1 — Files

1. Preserve Category as the estate vocabulary with stable IDs, rules and unique names.
   FileCategory stores assignments, provenance, removals and optional confirmed examples.
   Keep its foreign keys and IssueCategory. Add aliases to vocabulary entries. Preserve
   old links. No bulk reclassification or file moves.
2. Use the existing upload job and bounded PDF text or scan samples. Never supply filenames.
   Give Gemma a bounded estate vocabulary and remembered examples. Ask for a short description
   and up to five relevant tags alongside existing evidence. Reuse names and aliases.
   Allow automatic creation from a reviewed starter vocabulary only. Managers can add
   missing terms. Keep arbitrary document text out of the shared vocabulary.
3. Preserve monthly Finance and Invoice, human edits, vendor verification and custom rules.
   Recheck upload version and estate in the transaction. Keep scoring as a fallback if
   extraction fails. Leave photos manual and sealed bids out of AI.
4. Show descriptions under previews and editable tags in Details. Support ordinary text,
   aliases and combined tag queries in the shell. Count only applied tags on visible files.
   Keep filenames, vendors, signatures and document text searchable.
5. Test corrections, retries, disabled AI, tenant isolation, permissions, search, scans
   and stale jobs. Check Details and shell results in a browser. Compare predictions on a
   private reviewed sample before wider rollout. Track missed tags, false positives,
   duplicate names, corrections and inference cost per upload.

## Phase 2 — Issues, Equipment and Vendors

Reuse vocabulary IDs and matching utilities. Add tool-specific assignments with foreign
keys and provenance where missing. Check each tool's read permission before returning
even a count. Derive equipment tags from structured fields. Suggest issue and vendor tags
from descriptions. Keep explicit asset and company relationships.

## Phase 3 — Tenders, Map and inheritance

Derive tags from scope and linked equipment. Track the source relationship, remove only
its contributions on unlink and preserve human exclusions. Never expose sealed bids or
restricted relationships through suggestions, logs or counts.

## Phase 4 — Administration and evaluation

Add merge previews, collision resolution, usage counts and reversible alias management.
Evaluate estate corrections on held-out examples before changing prompts. Consider semantic
search only if ordinary search misses meaningful queries.

## Isolation and release

Each Void project uses its own database, storage and jobs. No central examples or training.
Apply additive migrations per project. Roll back the app without dropping decisions or
aliases. Recheck older documents only on request. No deployment during local development.
