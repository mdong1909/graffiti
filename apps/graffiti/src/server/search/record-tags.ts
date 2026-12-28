import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { tagKey, tagTerms, createTagMatcher } from "@graffiti/shared/tags/vocabulary.ts";
import type { TagTerm } from "@graffiti/shared/tags/vocabulary.ts";
import { and, eq, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  categories,
  tagDecisions,
  tenders,
  estateMaps,
  mapPins,
  equipment,
  equipmentCategories,
  equipmentItems,
} from "../../../db/schema/index";
import type { TagTarget, TagChoice } from "../../shared/record-tags";
import { findCategories } from "../../tools/files/categories.server";
import { formatMapPath } from "../../tools/map/paths";
import { formatTenderPath } from "../../tools/tenders/paths";

type Reader = MemberAccess & { estateId: number };
type Reads = Pick<Tx, "select">;
type Tag = TagTerm & { id: string };
type Subject = {
  id: string;
  title: string;
  detail: string;
  fields: Array<string>;
  linked?: Array<string>;
};
type Kind = TagTarget["kind"];
type Decision = TagTarget & { categoryId: string; applied: boolean | null };

const canEdit = (reader: Reader, kind: Kind) =>
  hasPermission(reader, kind === "Map" ? "map.annotate" : "tenders.manage");
const canRead = (reader: Reader, kind: Kind) =>
  hasPermission(reader, kind === "Map" ? "map.view" : "tenders.view");

const tenderSubjects = async (
  reads: Reads,
  estateId: number,
  id?: string,
  word?: string,
): Promise<Array<Subject>> => {
  const rows = await reads
    .select({
      id: tenders.id,
      title: tenders.title,
      detail: tenders.description,
    })
    .from(tenders)
    .where(
      and(
        eq(tenders.estateId, estateId),
        id ? eq(tenders.id, id) : undefined,
        word
          ? sql`strpos(lower(concat_ws(' ',${tenders.title},${tenders.description})),${word})>0`
          : undefined,
      ),
    )
    .orderBy(tenders.id);
  return rows.map((row) => ({ ...row, fields: [row.title, row.detail] }));
};

const mapSubjects = async (reads: Reads, reader: Reader, id?: string): Promise<Array<Subject>> => {
  const [map] = await reads
    .select({
      id: estateMaps.id,
      floors: sql<
        Array<{ id: string; name: string }>
      >`(select coalesce(jsonb_agg(jsonb_build_object('id',f->>'id','name',f->>'name')), '[]') from jsonb_array_elements(${estateMaps.drawing}->'floors') f)`,
      places: sql<
        Array<{ id: string; name: string; floorId: string; kind: string; area?: string }>
      >`(select coalesce(jsonb_agg(p - 'outline'), '[]') from jsonb_array_elements(${estateMaps.drawing}->'places') p)`,
      towers: sql<
        Array<{ id: string; name: string; stacks: Array<{ id: string; number: string }> }>
      >`(
        select coalesce(jsonb_agg(jsonb_build_object('id',t->>'id','name',t->>'name','stacks',
          (select jsonb_agg(jsonb_build_object('id',s->>'id','number',s->>'number')) from jsonb_array_elements(t->'stacks') s)
        )), '[]') from jsonb_array_elements(${estateMaps.drawing}->'towers') t
      )`,
    })
    .from(estateMaps)
    .where(eq(estateMaps.estateId, reader.estateId));
  if (!map) {
    return [];
  }
  const { floors, towers, places } = map;
  const floorNames = new Map(floors.map((f) => [f.id, f.name]));
  const shapes: Array<Subject> = [
    ...places.map((p) => ({
      id: p.id,
      title: p.name,
      detail: [p.area, floorNames.get(p.floorId), p.kind].filter(Boolean).join(" · "),
      fields: [p.name],
    })),
    ...towers.flatMap((t) => [
      { id: t.id, title: t.name, detail: "Tower", fields: [t.name] },
      ...t.stacks.map((stack) => ({
        id: stack.id,
        title: `Stack ${stack.number}`,
        detail: t.name,
        fields: [t.name],
      })),
    ]),
  ];
  const locations = new Map(shapes.map((s) => [s.id, s.title]));
  const canSeeEquipment = hasPermission(reader, "equipment.view");
  const pins = await reads
    .select({
      id: mapPins.id,
      kind: mapPins.kind,
      name: mapPins.name,
      note: mapPins.note,
      place: mapPins.placeId,
      floor: mapPins.floorId,
      level: mapPins.level,
      tile: equipment.name,
      item: equipmentItems.name,
      location: sql<string>`coalesce(nullif(${equipmentItems.location},''),${equipment.location})`,
      linked: sql<
        Array<string>
      >`array(select ${equipmentCategories.categoryId} from ${equipmentCategories} where ${equipmentCategories.equipmentId}=${equipment.id})`,
    })
    .from(mapPins)
    .leftJoin(equipmentItems, eq(equipmentItems.id, mapPins.equipmentItemId))
    .leftJoin(
      equipment,
      and(
        eq(equipment.estateId, reader.estateId),
        sql`${equipment.id}=coalesce(${mapPins.equipmentId},${equipmentItems.equipmentId})`,
      ),
    )
    .where(
      and(
        eq(mapPins.mapId, map.id),
        id ? eq(mapPins.id, id) : undefined,
        canSeeEquipment ? undefined : sql`${mapPins.kind}<>'equipment'`,
      ),
    )
    .orderBy(mapPins.id);
  const subjects = shapes.flatMap((s) => (!id || s.id === id ? [s] : []));
  return [
    ...subjects,
    ...pins.flatMap((pin) => {
      if (pin.kind === "equipment" && !pin.tile) {
        return [];
      }
      const title =
        pin.kind === "equipment"
          ? pin.item || pin.tile || "Equipment"
          : pin.name || pin.note || pin.kind;
      const detail = [
        pin.kind,
        pin.tile,
        pin.location,
        pin.note,
        pin.place && locations.get(pin.place),
        floorNames.get(pin.floor),
        pin.level && `Level ${pin.level}`,
      ]
        .filter((value) => value && value !== title)
        .join(" · ");
      return [
        {
          id: pin.id,
          title,
          detail,
          linked: pin.linked,
          fields:
            pin.kind === "equipment"
              ? []
              : [pin.name ?? "", pin.note ?? "", pin.kind === "camera" ? "CCTV" : ""],
        },
      ];
    }),
  ];
};

const loadSubjects = async (
  reads: Reads,
  reader: Reader,
  kind: Kind,
  vocabulary: ReadonlyArray<Tag>,
  id?: string,
  word?: string,
) => {
  if (!canRead(reader, kind)) {
    return [];
  }
  // One at a time, because a transaction runs one query at once.
  const subjects =
    kind === "Map"
      ? await mapSubjects(reads, reader, id)
      : await tenderSubjects(reads, reader.estateId, id, word);
  const decisions = await reads
    .select({
      recordId: tagDecisions.recordId,
      categoryId: tagDecisions.categoryId,
      applied: tagDecisions.applied,
    })
    .from(tagDecisions)
    .where(
      and(
        eq(tagDecisions.estateId, reader.estateId),
        eq(tagDecisions.kind, kind),
        id ? eq(tagDecisions.recordId, id) : undefined,
      ),
    );
  const overrides = new Map<string, Map<string, boolean>>();
  for (const row of decisions) {
    const choices = overrides.get(row.recordId) ?? new Map<string, boolean>();
    choices.set(row.categoryId, row.applied);
    overrides.set(row.recordId, choices);
  }
  const match = createTagMatcher(vocabulary);
  return subjects.map((subject) => {
    const sources = new Map<string, string>();
    for (const tag of match(subject.fields)) {
      sources.set(tag.id, kind === "Map" ? "Map details" : "Tender scope");
    }
    for (const linked of subject.linked ?? []) {
      sources.set(linked, "Equipment");
    }
    const manual = overrides.get(subject.id);
    return { ...subject, sources, manual };
  });
};

export const searchSubjects = async (
  reader: Reader,
  kind: Kind,
  vocabulary: ReadonlyArray<Tag>,
  /** For each tag asked for, the ids it can be. */
  selected: ReadonlyArray<ReadonlyArray<string>>,
  parts: Array<string>,
  /** The transaction to read in, when what's found decides what it writes. */
  reads: Reads = db,
) => {
  if (selected.some((ids) => ids.length === 0)) {
    return [];
  }
  const word = selected.length
    ? undefined
    : parts.find(
        (part) =>
          !vocabulary.some((tag) => tagTerms(tag).some((term) => tagKey(term).includes(part))),
      );
  const subjects = await loadSubjects(reads, reader, kind, vocabulary, undefined, word);
  const terms = new Map(vocabulary.map((tag) => [tag.id, tagTerms(tag).map(tagKey)]));
  return subjects.flatMap(({ id, title, detail, sources, manual }) => {
    const ids = new Set(sources.keys());
    for (const [tag, applied] of manual ?? []) {
      if (applied) {
        ids.add(tag);
      } else {
        ids.delete(tag);
      }
    }
    const tagIds = [...ids].filter((tag) => terms.has(tag));
    const text = [
      tagKey(title),
      tagKey(detail),
      ...tagIds.flatMap((tag) => terms.get(tag) ?? []),
    ].join(" ");
    if (
      selected.length
        ? !selected.every((group) => group.some((tag) => ids.has(tag)))
        : !parts.every((part) => text.includes(part))
    ) {
      return [];
    }
    return [
      {
        id: kind === "Map" ? "map:" + id : id,
        recordId: id,
        title: title.slice(0, 120),
        subtitle: detail.slice(0, 120),
        group: kind,
        tagIds,
        href: kind === "Map" ? formatMapPath(id) : formatTenderPath(id),
      },
    ];
  });
};

export const readTags = async (reader: Reader, { kind, recordId }: TagTarget) => {
  const vocabulary = await findCategories(reader.estateId);
  const [subject] = await loadSubjects(db, reader, kind, vocabulary, recordId);
  if (!subject) {
    return null;
  }
  const choices: Array<TagChoice> = vocabulary.map(({ id, name }) => ({
    id,
    name,
    source: subject.sources.get(id) ?? null,
    decision: subject.manual?.get(id) ?? null,
  }));
  return { choices, canEdit: canEdit(reader, kind) };
};

export const changeTag = async (
  reader: Reader,
  { kind, recordId, categoryId, applied }: Decision,
) => {
  if (!canRead(reader, kind) || !canEdit(reader, kind)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }
  const { estateId } = reader;
  await db.transaction(async (tx) => {
    const [tag] = await tx
      .select({
        id: categories.id,
      })
      .from(categories)
      .where(and(eq(categories.estateId, estateId), eq(categories.id, categoryId)))
      .for("key share");
    if (!tag) {
      throw missing();
    }
    let mapId: string | null = null;
    let pinId: string | null = null;
    if (kind === "Tenders") {
      const [tender] = await tx
        .select({
          id: tenders.id,
        })
        .from(tenders)
        .where(and(eq(tenders.estateId, estateId), eq(tenders.id, recordId)))
        .for("key share");
      if (!tender) {
        throw missing();
      }
    } else {
      const [map] = await tx
        .select({
          id: estateMaps.id,
          drawing: estateMaps.drawing,
        })
        .from(estateMaps)
        .where(eq(estateMaps.estateId, estateId))
        .for("update");
      if (!map) {
        throw missing();
      }
      const [pin] = await tx
        .select({
          kind: mapPins.kind,
        })
        .from(mapPins)
        .where(and(eq(mapPins.mapId, map.id), eq(mapPins.id, recordId)));
      if (pin) {
        if (pin.kind === "equipment" && !hasPermission(reader, "equipment.view")) {
          throw missing();
        }
        pinId = recordId;
      } else if (
        map.drawing.places.some((p) => p.id === recordId) ||
        map.drawing.towers.some((t) => t.id === recordId || t.stacks.some((s) => s.id === recordId))
      ) {
        mapId = map.id;
      } else {
        throw missing();
      }
    }
    if (applied === null) {
      await tx
        .delete(tagDecisions)
        .where(
          and(
            eq(tagDecisions.estateId, estateId),
            eq(tagDecisions.kind, kind),
            eq(tagDecisions.recordId, recordId),
            eq(tagDecisions.categoryId, categoryId),
          ),
        );
      return;
    }
    await tx
      .insert(tagDecisions)
      .values({
        estateId,
        kind,
        recordId,
        categoryId,
        applied,
        mapId,
        pinId,
        tenderId: kind === "Tenders" ? recordId : null,
      })
      .onConflictDoUpdate({
        target: [
          tagDecisions.estateId,
          tagDecisions.kind,
          tagDecisions.recordId,
          tagDecisions.categoryId,
        ],
        set: {
          applied,
        },
      });
  });
};

const missing = () => new AppError(AppErrorCode.NOT_FOUND, { message: "Record or tag not found" });
