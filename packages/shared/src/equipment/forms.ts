import { z } from "zod";

import { getCurrentUnit, getOnlyItem, suggestItemName } from "./equipment.ts";
import type { Equipment } from "./equipment.ts";
import { isEquipmentIcon } from "./icons.ts";
import {
  MAX_ITEMS_AT_ONCE,
  ZCountSchema,
  ZEquipmentDetailsSchema,
  ZShortTextSchema,
} from "./inputs.ts";
import type { CreateEquipmentInput, ItemInput, UpdateEquipmentInput } from "./inputs.ts";

const ZItemEntrySchema = z.object({
  id: z.string(),
  /** Null until someone types one, and until then it's the suggested one. */
  name: ZShortTextSchema.nullable(),
  location: ZShortTextSchema,
  serialNumber: ZShortTextSchema,
});

export type ItemEntry = z.infer<typeof ZItemEntrySchema>;

const ZEntriesSchema = z.object({
  /** Null while the number is being typed. */
  count: ZCountSchema.nullable(),
  /** Rows past the number are kept, in case it goes up again. The first is there for a single thing too. */
  items: z.array(ZItemEntrySchema),
});

export type ItemEntries = z.infer<typeof ZEntriesSchema>;

export const ZEquipmentFormSchema = ZEquipmentDetailsSchema.extend({
  /** Empty when it isn't known. */
  vendor: ZShortTextSchema,
  ...ZEntriesSchema.shape,
  tellsApart: z.boolean(),
}).superRefine((values, context) => {
  addProblems(findCountProblem(values), context);

  if (isListed(values)) {
    addProblems(findNameProblems(values), context);
  }
});

export type EquipmentFormValues = z.infer<typeof ZEquipmentFormSchema>;

export const ZAddItemsFormSchema = ZEntriesSchema.superRefine((values, context) => {
  addProblems(findCountProblem(values), context);
  addProblems(findNameProblems(values), context);

  if ((values.count ?? 0) > MAX_ITEMS_AT_ONCE) {
    addProblems([{ path: ["count"], message: `Up to ${MAX_ITEMS_AT_ONCE} at once` }], context);
  }
});

export const ZLinkFileFormSchema = z.object({
  fileId: z.string().min(1, { message: "Pick a file" }),
  isOnlyThisUnit: z.boolean(),
});

/** Whether the form for a new tile lists each one. */
export const isListed = ({
  count,
  tellsApart,
}: Pick<EquipmentFormValues, "count" | "tellsApart">) =>
  tellsApart && count !== null && count > 1 && count <= MAX_ITEMS_AT_ONCE;

export const readEquipmentForm = (equipment: Equipment | undefined): EquipmentFormValues => {
  const only = equipment && getOnlyItem(equipment);

  return {
    name: equipment?.name ?? "",
    icon: equipment && isEquipmentIcon(equipment.icon) ? equipment.icon : "toolbox",
    location: equipment?.location ?? "",
    categoryIds: equipment?.categories.map(({ id }) => id) ?? [],
    vendor: equipment?.vendor ?? "",
    model: equipment?.model ?? "",
    notes: equipment?.notes ?? "",
    count: equipment?.count ?? 1,
    tellsApart: true,
    items: [makeEntry((only && getCurrentUnit(only)?.serialNumber) ?? "")],
  };
};

/** The rows for as many items as someone says there are. */
export const changeCount = (items: ReadonlyArray<ItemEntry>, count: number | null): ItemEntries => {
  const missing = Math.min(count ?? 0, MAX_ITEMS_AT_ONCE) - items.length;

  return {
    count,
    items: [...items, ...Array.from({ length: Math.max(0, missing) }, () => makeEntry())],
  };
};

export const nameEntry = ({ name }: Pick<ItemEntry, "name">, tileName: string, number: number) =>
  name ?? suggestItemName(tileName, number);

type NamingOptions = {
  /** What the tile is called, which the suggested names follow. */
  tileName: string;
  /** The number the first suggested name has. */
  startsAt?: number;
};

export const toItems = (
  { count, items }: ItemEntries,
  { tileName, startsAt = 1 }: NamingOptions,
): Array<ItemInput> =>
  items.slice(0, count ?? 0).map((entry, index) => ({
    name: nameEntry(entry, tileName, startsAt + index),
    location: entry.location,
    serialNumber: entry.serialNumber,
  }));

export const toCreateInput = (values: EquipmentFormValues): CreateEquipmentInput => {
  const details = toDetails(values);

  if (isListed(values)) {
    return {
      ...details,
      count: null,
      items: toItems(values, { tileName: values.name }),
    };
  }

  if (values.count !== null && values.count > 1) {
    return {
      ...details,
      count: values.count,
      items: [],
    };
  }

  const first = values.items[0];

  return {
    ...details,
    // Typed in the first row, before the others were taken away.
    location: values.location || (first?.location ?? ""),
    count: null,
    items: [
      {
        name: first?.name || values.name,
        location: first?.location ?? "",
        serialNumber: first?.serialNumber ?? "",
      },
    ],
  };
};

export const toUpdateInput = (
  equipment: Equipment,
  values: EquipmentFormValues,
): UpdateEquipmentInput => ({
  ...toDetails(values),
  id: equipment.id,
  ...(equipment.count !== null && values.count !== null && { count: values.count }),
  ...(getOnlyItem(equipment) && { serialNumber: values.items[0]?.serialNumber ?? "" }),
});

const toDetails = ({
  name,
  icon,
  location,
  categoryIds,
  vendor,
  model,
  notes,
}: EquipmentFormValues) => ({
  name,
  icon,
  location,
  categoryIds,
  vendor: vendor || null,
  model,
  notes,
});

const makeEntry = (serialNumber = ""): ItemEntry => ({
  id: crypto.randomUUID(),
  name: null,
  location: "",
  serialNumber,
});

type Problem = { path: Array<string | number>; message: string };

const findCountProblem = ({ count }: ItemEntries): Array<Problem> =>
  count === null ? [{ path: ["count"], message: "Say how many there are" }] : [];

/** Only in the rows that show. */
const findNameProblems = ({ count, items }: ItemEntries): Array<Problem> =>
  items
    .slice(0, count ?? 0)
    .flatMap(({ name }, index) =>
      name === "" ? [{ path: ["items", index, "name"], message: "Give it a name" }] : [],
    );

const addProblems = (problems: ReadonlyArray<Problem>, context: z.RefinementCtx) => {
  for (const problem of problems) {
    context.addIssue({
      code: "custom",
      ...problem,
    });
  }
};
