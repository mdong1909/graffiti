import {
  hasPermission,
  hasSomePermission,
  SEE_FILES,
  SEE_ISSUES,
} from "@graffiti/shared/constants/permissions.ts";
import { matchTier } from "@graffiti/shared/search/rank.ts";
import {
  findRequestedTags,
  tagKey,
  tagTerms,
  requestedTags,
  resolveTag,
} from "@graffiti/shared/tags/vocabulary.ts";
import { and, eq, sql, inArray, or } from "drizzle-orm";
import type { SQL, SQLWrapper } from "drizzle-orm";

import { db } from "../../../db/client";
import {
  issues,
  issueCategories,
  equipment,
  equipmentCategories,
  equipmentItems,
  equipmentUnits,
  vendors,
} from "../../../db/schema/index";
import { pageSize, readIssueReference, tools } from "../../shared/estate-search";
import type { Hit, SearchArgs } from "../../shared/estate-search";
import { formatEquipmentPath } from "../../tools/equipment/paths";
import { findCategories } from "../../tools/files/categories.server";
import { splitWords } from "../../tools/files/matches-words";
import { searchFiles } from "../../tools/files/search-files.server";
import { formatIssuePath } from "../../tools/issues/paths";
import { isVisibleIssue } from "../../tools/issues/visible-issues.server";
import { formatVendorPath } from "../../tools/vendors/paths";
import { searchVendors } from "../../tools/vendors/search-vendors.server";
import type { ActiveMembership } from "../team/get-active-team";
import { searchSubjects } from "./record-tags";
type Tag = { id: string; name: string; aliases: Array<string> };
type Match = Hit & { tagIds: Array<string>; identifier?: string; recordId?: string };

/** What a member may see that matches. A contractor finds only their own issues and files, and none of the estate's tags. */
export const searchEstate = async (
  membership: ActiveMembership,
  { query, tool, page }: SearchArgs,
) => {
  const { estateId } = membership;
  const seesAll = hasPermission(membership, "files.view");
  const vocabulary = seesAll ? await findCategories(estateId) : [];
  const keys = requestedTags(query);
  const selected = findRequestedTags(vocabulary, keys).map((tags) => tags.map(({ id }) => id));
  const typed = tagKey(query);
  const parts = splitWords(query);
  // A tag can be called "42" too, and `#` is how a tag is asked for.
  const issueNumber = keys.some((key) => resolveTag(vocabulary, key))
    ? null
    : readIssueReference(query);
  const matches = (
    text: SQL,
    assignment: SQLWrapper,
    owner: SQLWrapper,
    tagId: SQLWrapper,
    id: SQLWrapper,
  ) => {
    const tagged = (ids: Array<string>): SQL =>
      ids.length
        ? sql`exists (select 1 from ${assignment} where ${owner} = ${id} and ${inArray(tagId, ids)})`
        : sql`false`;
    return selected.length
      ? and(...selected.map(tagged))
      : and(
          ...parts.map((word) =>
            or(
              sql`strpos(lower(${text}),${word}) > 0`,
              tagged(vocabulary.filter((tag) => contains(tag, word)).map((tag) => tag.id)),
            ),
          ),
        );
  };
  const [fileResults, vendorResults, issueRows, equipmentRows, tenderRows, mapRows] =
    await Promise.all([
      hasSomePermission(membership, SEE_FILES)
        ? searchFiles({
            membership,
            words: query,
            now: new Date(),
            vocabulary: seesAll ? vocabulary : undefined,
          })
        : null,
      hasPermission(membership, "vendors.view")
        ? searchVendors({ estateId, words: query, vocabulary })
        : null,
      hasSomePermission(membership, SEE_ISSUES)
        ? db
            .select({
              id: issues.id,
              title: issues.title,
              number: issues.number,
              description: sql<string>`left(${issues.description},96)`,
              tagIds: sql<
                Array<string>
              >`array(select ${issueCategories.categoryId} from ${issueCategories} where ${issueCategories.issueId}=${issues.id})`,
            })
            .from(issues)
            .where(
              and(
                isVisibleIssue(membership),
                or(
                  issueNumber === null ? undefined : eq(issues.number, issueNumber),
                  matches(
                    sql`concat_ws(' ',${issues.title},${issues.description},'Issue',${issues.number})`,
                    issueCategories,
                    issueCategories.issueId,
                    issueCategories.categoryId,
                    issues.id,
                  ),
                ),
              ),
            )
            .orderBy(issues.number)
        : [],
      hasPermission(membership, "equipment.view")
        ? db
            .select({
              id: equipment.id,
              title: equipment.name,
              location: equipment.location,
              model: equipment.model,
              vendor: vendors.name,
              items: sql<Array<string>>`array(${itemsOfEquipment})`,
              serials: sql<Array<string>>`array(${serialsOfEquipment})`,
              tagIds: sql<
                Array<string>
              >`array(select ${equipmentCategories.categoryId} from ${equipmentCategories} where ${equipmentCategories.equipmentId}=${equipment.id})`,
            })
            .from(equipment)
            .leftJoin(vendors, eq(vendors.id, equipment.vendorId))
            .where(
              and(
                eq(equipment.estateId, estateId),
                matches(
                  sql`concat_ws(' ',${equipment.name},${equipment.location},${equipment.model},${equipment.notes},${vendors.name},array_to_string(array(${itemsOfEquipment}),' '),array_to_string(array(${serialsOfEquipment}),' '))`,
                  equipmentCategories,
                  equipmentCategories.equipmentId,
                  equipmentCategories.categoryId,
                  equipment.id,
                ),
              ),
            )
            .orderBy(equipment.name, equipment.id)
        : [],
      searchSubjects(membership, "Tenders", vocabulary, selected, parts),
      searchSubjects(membership, "Map", vocabulary, selected, parts),
    ]);
  const byName = new Map(vocabulary.map((tag) => [tag.name, tag.id]));
  const rows: Array<Match> = [
    ...tenderRows,
    ...mapRows,
    ...(fileResults?.files ?? []).map(({ id, name, about, href, status, isPhoto }) => ({
      id,
      title: name,
      subtitle: about,
      href,
      status,
      isPhoto,
      group: "Files" as const,
      tagIds: (fileResults?.assigned.get(id) ?? []).flatMap((name) => byName.get(name) ?? []),
    })),
    ...issueRows.map(({ id, title, number, description, tagIds }) => ({
      id,
      title,
      tagIds,
      identifier: String(number),
      subtitle: [`Issue ${number}`, description].filter(Boolean).join(" · "),
      href: formatIssuePath(number),
      group: "Issues" as const,
    })),
    ...equipmentRows.map(({ id, title, location, model, tagIds, vendor, items, serials }) => ({
      id,
      title,
      tagIds,
      identifier: serials.find((serial) => serial.toLowerCase() === typed) ?? model,
      subtitle: [
        location,
        model,
        ...findUnseenMatches(parts, [title, location, model], [vendor ?? "", ...items, ...serials]),
      ]
        .filter(Boolean)
        .join(" · "),
      href: formatEquipmentPath(id),
      group: "Equipment" as const,
    })),
    ...(vendorResults?.vendors ?? []).map(({ id, name, about, isArchived }) => ({
      id,
      title: name,
      subtitle: about,
      tagIds: vendorResults?.assigned.get(id) ?? [],
      identifier: vendorResults?.identifiers.get(id) ?? "",
      status: isArchived ? { label: "Archived", tone: "neutral" as const } : null,
      href: formatVendorPath(id),
      group: "Vendors" as const,
    })),
  ];
  const counts = tools.map((group) => rows.filter((row) => row.group === group).length);
  const suggested = vocabulary.filter((tag) =>
    contains(tag, keys.length === 1 ? keys[0] : typed.replace(/^#/, "")),
  );
  const tags = suggested
    .map(({ id, name }) => ({
      id,
      name,
      count: rows.filter((row) => row.tagIds.includes(id)).length,
    }))
    .filter((tag) => tag.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);
  const fullTags = new Set(vocabulary.filter((tag) => contains(tag, typed)).map((tag) => tag.id));
  const goTo =
    issueNumber === null
      ? undefined
      : rows.find((row) => row.group === "Issues" && row.identifier === String(issueNumber));
  const rank = (row: Match) => {
    if (row === goTo) {
      return -1;
    }
    if (tagKey(row.title) === typed || row.identifier?.toLowerCase() === typed) {
      return 0;
    }
    if (matchTier(row.title, query) <= STARTS_OF_WORDS) {
      return 1;
    }
    if (selected.length || row.tagIds.some((id) => fullTags.has(id))) {
      return 2;
    }
    return tagKey(row.title).includes(typed) ? 3 : 4;
  };
  const positions = new Map<string, number>();
  const found = rows
    .flatMap((row) => {
      if (tool && row.group !== tool) {
        return [];
      }
      const score = rank(row);
      const key = row.group + score;
      const position = positions.get(key) ?? 0;
      positions.set(key, position + 1);
      return [{ row, rank: score, position }];
    })
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        a.position - b.position ||
        a.row.group.localeCompare(b.row.group) ||
        a.row.id.localeCompare(b.row.id),
    );
  const offset = page ? (page - 1) * pageSize : 0;
  const hits: Array<Hit> = found
    .slice(offset, offset + (page ? pageSize : 12 - tags.length))
    .map(({ row: { tagIds: _, identifier: __, recordId: ___, ...hit } }) => hit);
  return { hits, tags, total: found.length, counts, goTo: goTo?.id ?? null };
};

const itemsOfEquipment = sql`select concat_ws(', ',nullif(${equipmentItems.name},''),nullif(${equipmentItems.location},'')) from ${equipmentItems} where ${equipmentItems.equipmentId}=${equipment.id} order by ${equipmentItems.name}`;

// Replaced ones too, since a serial number is often looked up from an old report.
const serialsOfEquipment = sql`select ${equipmentUnits.serialNumber} from ${equipmentUnits} inner join ${equipmentItems} on ${equipmentItems.id}=${equipmentUnits.itemId} where ${equipmentItems.equipmentId}=${equipment.id} and ${equipmentUnits.serialNumber}<>'' order by ${equipmentUnits.replacedOn} desc`;

// The last of `matchTier`'s tiers where each word typed starts a word of the title, so "port" isn't in "Report".
const STARTS_OF_WORDS = 4;

const has = (text: string, word: string) => text.toLowerCase().includes(word);

/** What matched each word that the row doesn't show, so it says why it was found. */
const findUnseenMatches = (
  parts: ReadonlyArray<string>,
  shown: ReadonlyArray<string>,
  hidden: ReadonlyArray<string>,
) => {
  // Words typed together are in one place's name more often than in several: "block b" isn't in "Block A, by the lift".
  const typed = parts.join(" ");
  const phrase = hidden.find((text) => has(text, typed));

  if (phrase !== undefined && !shown.some((text) => has(text, typed))) {
    return [phrase];
  }

  return new Set(
    parts
      .filter((word) => !shown.some((text) => has(text, word)))
      .flatMap((word) => hidden.find((text) => has(text, word)) ?? []),
  );
};

const contains = (tag: Tag, word: string) =>
  tagTerms(tag).some((term) => tagKey(term).includes(word));
