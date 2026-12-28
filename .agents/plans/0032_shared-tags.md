# Shared estate tags and shell search

Find a record by subject even if its filename is meaningless. The shell is the only
search entry point. Use ordinary text and database matching with no inference per search.

This merges [0031 estate filing](0031_estate-filing.md) with cross-tool discovery.
Tags are a core Graffiti feature available to every tool, including future tools.
Each condo owns one vocabulary of stable IDs, names and aliases. Category is a legacy
storage name. Users see tags with no separate category or document type requirement.
Keep vendor links separate. Each tool supplies permission-checked matches, source IDs,
display text and links to the original records. A tag rename applies across tools.

## Shell search and relevance

1. Reuse PostgreSQL full-text search and the baseline pg_trgm extension. Add indexes
   for normalized terms and aliases as needed. Query indexed candidates in each allowed
   tool before loading details. Replace the per-query read of every file. Debounce typing,
   discard stale replies and cap dropdown results. Fetch totals and pages on demand.
2. Normalize case and whitespace, preserve identifiers and recognize longest phrases
   first. Resolve exact names and estate aliases (elevator → Lifts, E&O → Errors and
   omissions). Use prefix matching as users type. Try indexed trigram similarity for
   unmatched words of four or more characters. Suggest ambiguous corrections, never
   silently rewrite short codes, invoice numbers or selected tags.
3. Rank exact identifiers and titles first, then titles with every word, then full tag coverage, descriptions and
   weaker fuzzy or body-only matches. Prefer matches covering all query concepts.
   Explicit tag selections require every selected ID. Keep related terms distinct from
   synonyms. A quote and a tender may be related without being interchangeable.
4. Group suggestions and top records by tool in the shell. Open a record directly.
   Selecting a tag offers all visible records carrying it across tools. Show all for
   free text preserves the query and ranking. Both use the same permission checks
   before ranking, snippets, suggestions or counts. Provide tool tabs and pagination
   on the results page, keeping the only search input in the shell.
   A `#` query that names no tag yet matches every tag containing it, so results show while typing.
5. Benchmark exact, typo, alias, multi-tag, ambiguous and no-match queries on reviewed
   examples. Target an intended match in the first three for at least 90% of known-item
   queries and p95 server latency under 200 ms at 10k and 100k records per estate.
   Not done yet: fuzzy matching, the extra indexes and this benchmark. Measure cold and warm runs, query plans, index storage and database cost. Require
   zero unauthorized disclosures. Compare a dedicated engine only if tuning falls short.

## Phase 1 — Files

Apply human decisions first, then estate rules, then defaults and model suggestions.
Offer a per-file correction or an explicit choice to remember a pattern. Exclude machine
decisions, deleted records and superseded versions from examples. Recheck rule freshness.
Verify the primary vendor from content, using a registration number or unambiguous
name and aliases under the vendor lock. Create only a verified missing primary vendor.
For policies prefer the insurer. Leave comparisons and multi-payee summaries unlinked.
Preserve manual links, flag conflicts for review and skip date extraction.

1. Preserve Category as the estate vocabulary with stable IDs, rules and unique names.
   FileCategory stores assignments, provenance, removals and optional confirmed examples.
   Keep its foreign keys and IssueCategory. Add aliases to vocabulary entries. Preserve
   old links. No bulk reclassification or file moves.
2. Use the existing upload job and bounded PDF text or scan samples. Never supply filenames.
   Give Gemma a bounded estate vocabulary and remembered examples. Ask for a short description
   and up to five relevant tags alongside existing evidence. Reuse names and aliases.
   Allow automatic creation from a reviewed starter vocabulary only. Managers can add
   missing terms. Keep arbitrary document text out of the shared vocabulary.
3. Apply the same estate filing rules and tag suggestions to every submission. Preserve human edits and vendor verification.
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

Tenders and Map join the four existing record tools. Home remains a feed. Tender
tags come from the title and scope only. Map places, towers, stacks and pins open
directly from shell results. A pin follows the current equipment tile or item.
Compute these defaults from the current condo vocabulary at read time. Persist
only manual additions and exclusions in TagDecision. Reset removes one override.
Keep tags for surviving map IDs on reimport and discard removed targets. Do not
send content to another model or include invitations, bids or bid attachments.

## Phase 4 — Administration and evaluation

Add merge previews, collision resolution, usage counts and reversible alias management.
Evaluate estate corrections on held-out examples before changing prompts. Consider semantic
search only if ordinary search misses meaningful queries.

Estate admins preview and confirm permanent merges. Manual choices win over AI,
and the retained tag wins when two people disagree. Removing the merged tag never takes off a
retained tag that is applied. Renaming a starter tag keeps its old name as an alias. Editors can undo their last
alias change while settings stays open, provided the aliases have not changed since.
Count only records the viewer can access. Compare the last 100 usable human decisions
against other files in this estate, skipping ties with conflicting decisions.
This is a consistency baseline. Keep prompts unchanged pending a separate model evaluation.

## Isolation and release

Each Void project uses its own database, storage and jobs. No central examples or training.
Apply additive migrations per project. Roll back the app without dropping decisions or
aliases. Recheck older documents only on request. Adding a tag, or changing its name,
description or rules, asks about that one tag on PDFs with no answer about it yet. No deployment during local development.
