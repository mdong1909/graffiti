import { z } from "zod";

/** Pixels on the plan, across then down. An estate is drawn about 1,000 across. */
const ZPointSchema = z
  .tuple([z.number().min(-5000).max(5000), z.number().min(-5000).max(5000)])
  .readonly();

const ZShapeSchema = z.array(ZPointSchema).min(3).max(200);

const ZLineSchema = z.array(ZPointSchema).min(2).max(200);

const ZIdSchema = z.string().min(1).max(80);

const ZNameSchema = z.string().min(1).max(120);

const ZLevelSchema = z.number().int().min(1).max(100);

const ZFloorSchema = z.object({
  id: ZIdSchema,
  name: ZNameSchema,
  outline: ZShapeSchema,
  roads: z.array(ZLineSchema).max(200),
  paths: z.array(ZLineSchema).max(200),
  /** A row of parking lots each: its first side runs along the row. */
  bays: z
    .array(
      z.object({
        outline: z.array(ZPointSchema).length(4),
        count: z.number().int().min(1).max(500),
      }),
    )
    .max(200),
  trees: z
    .array(
      z.object({
        at: ZPointSchema,
        radius: z.number().min(1).max(50),
      }),
    )
    .max(2000),
});

const ZStackSchema = z.object({
  id: ZIdSchema,
  number: z.string().min(1).max(10),
  typeId: ZIdSchema,
  firstLevel: ZLevelSchema,
  lastLevel: ZLevelSchema,
  outline: ZShapeSchema,
});

const ZTowerSchema = z.object({
  id: ZIdSchema,
  name: ZNameSchema,
  levels: ZLevelSchema,
  /** Where its name goes, when the middle would cover a stack's number. */
  labelAt: ZPointSchema.optional(),
  /** The corridors and lifts between its stacks. */
  cores: z.array(ZShapeSchema).max(20).optional(),
  stacks: z.array(ZStackSchema).min(1).max(200),
});

const ZPlaceSchema = z.object({
  id: ZIdSchema,
  name: ZNameSchema,
  kind: z.enum(["water", "lawn", "play", "court", "deck", "building", "room", "lobby", "ramp"]),
  floorId: ZIdSchema,
  area: ZNameSchema.optional(),
  /** How many levels a building has. */
  levels: ZLevelSchema.optional(),
  /** The level it's on, for a place up in the air like a sky garden. */
  level: ZLevelSchema.optional(),
  outline: ZShapeSchema,
});

export const ZMarkerSchema = z.object({
  id: ZIdSchema,
  kind: z.enum(["camera", "equipment", "note"]),
  /** What a camera is called. */
  name: z.string().trim().min(1).max(120).optional(),
  /** The item or tile in Equipment, which has everything else about it. */
  equipmentId: ZIdSchema.optional(),
  floorId: ZIdSchema,
  at: ZPointSchema,
  /** The tower, stack or place it belongs to. */
  placeId: ZIdSchema.optional(),
  /** The level of the tower it's on. */
  level: ZLevelSchema.optional(),
  /** Which way a camera looks, in degrees clockwise from the top of the plan. */
  facing: z.number().min(0).max(360).optional(),
  /** What a note says, or more about a camera. */
  note: z.string().trim().max(500).optional(),
});

const ZMapFileShapeSchema = z.object({
  version: z.literal(1),
  name: ZNameSchema,
  homeTypes: z
    .array(
      z.object({
        id: ZIdSchema,
        name: ZNameSchema,
      }),
    )
    .min(1)
    .max(20),
  /** The first is the ground, where the towers stand. */
  floors: z.array(ZFloorSchema).min(1).max(10),
  towers: z.array(ZTowerSchema).max(100),
  places: z.array(ZPlaceSchema).max(1000),
  markers: z.array(ZMarkerSchema).max(5000),
});

export type Estate = z.infer<typeof ZMapFileShapeSchema>;
export type Floor = Estate["floors"][number];
export type Tower = Estate["towers"][number];
export type Stack = Tower["stacks"][number];
export type Place = Estate["places"][number];
export type Marker = Estate["markers"][number];
export type MarkerKind = Marker["kind"];

/** Everything the parts of a file say about each other, which the shape alone can't check. */
const ZMapFileSchema = ZMapFileShapeSchema.superRefine((estate, context) => {
  const report = (message: string) => context.addIssue({ code: "custom", message });

  const { towers, places, markers } = estate;
  const stacks = towers.flatMap((tower) => tower.stacks);
  const floorIds = new Set(estate.floors.map(({ id }) => id));
  const typeIds = new Set(estate.homeTypes.map(({ id }) => id));
  const spotIds = new Set([...towers, ...stacks, ...places].map(({ id }) => id));

  for (const id of findRepeatedIds(estate.floors)) {
    report(`Two floors have the id “${id}”`);
  }

  for (const id of findRepeatedIds(estate.homeTypes)) {
    report(`Two home types have the id “${id}”`);
  }

  for (const id of findRepeatedIds([...towers, ...stacks, ...places, ...markers])) {
    report(`Two things have the id “${id}”`);
  }

  for (const tower of towers) {
    for (const { number, typeId, firstLevel, lastLevel } of tower.stacks) {
      if (!typeIds.has(typeId)) {
        report(`Stack ${number} has a home type that isn’t in the file, “${typeId}”`);
      }

      if (firstLevel > lastLevel || lastLevel > tower.levels) {
        report(`Stack ${number} has levels that ${tower.name} doesn’t`);
      }
    }
  }

  const pinned = markers.flatMap(({ kind, equipmentId }) =>
    kind === "equipment" && equipmentId ? [equipmentId] : [],
  );

  for (const { id, kind, name, equipmentId, note } of markers) {
    if (kind === "camera" && !name) {
      report(`The camera “${id}” has no name`);
    }

    if (kind === "equipment" && !equipmentId) {
      report(`The equipment “${id}” doesn’t say which item it is`);
    }

    if (kind === "note" && !note) {
      report(`The note “${id}” is empty`);
    }
  }

  if (new Set(pinned).size < pinned.length) {
    report("The same equipment is on the map twice");
  }

  for (const { id, name = id, floorId } of [...places, ...markers]) {
    if (!floorIds.has(floorId)) {
      report(`${name} is on a floor that isn’t in the file, “${floorId}”`);
    }
  }

  for (const { id, name = id, placeId, level = 0 } of markers) {
    const tower = towers.find(
      ({ id: towerId, stacks: ownStacks }) =>
        towerId === placeId || ownStacks.some((stack) => stack.id === placeId),
    );

    if (tower && level > tower.levels) {
      report(`${name} is on a level that ${tower.name} doesn’t have`);
    }

    if (placeId !== undefined && !spotIds.has(placeId)) {
      report(`${name} belongs to a place that isn’t in the file, “${placeId}”`);
    }
  }
});

const ZMapFileTextSchema = z
  .string()
  .transform((text, context) => {
    try {
      const json: unknown = JSON.parse(text);

      return json;
    } catch {
      context.addIssue({
        code: "custom",
        message: "This isn’t a map file: it can’t be read as JSON",
      });

      return z.NEVER;
    }
  })
  .pipe(ZMapFileSchema);

/** Without what people put on it, which changes one at a time. */
export type Drawing = Omit<Estate, "markers">;

/** About ten times what a large estate needs. */
/**
 * In bytes, without spaces between its parts. Fate takes 1 MB in a request, and quoting a file inside one can double
 * its length.
 */
export const MAX_MAP_FILE_LENGTH = 500 * 1024;

export const MAP_TOO_LARGE = "It’s over 500 KB, which is more than a map can hold";

type MapFileResult =
  | { estate: Estate; problems: null }
  | { estate: null; problems: ReadonlyArray<string> };

/** Reads a map file, or says what's wrong with it in words the person importing it can act on. */
export const parseMapFile = (text: string): MapFileResult =>
  readResult(ZMapFileTextSchema.safeParse(text));

/** The same checks for a map that has just been changed, so what's saved could always be imported again. */
export const checkMap = (estate: Estate): MapFileResult =>
  readResult(ZMapFileSchema.safeParse(estate));

/** Without spaces, which is how its size is checked, so a map that could be saved is never too large to import. */
export const writeMapFile = (estate: Estate) => JSON.stringify(estate);

const getByteLength = (text: string) => new TextEncoder().encode(text).length;

const readResult = (result: z.ZodSafeParseResult<Estate>): MapFileResult => {
  if (!result.success) {
    return {
      estate: null,
      problems: result.error.issues.map(({ code, path, message }) =>
        code === "custom" ? message : describeProblem(path.map(String)),
      ),
    };
  }

  if (getByteLength(writeMapFile(result.data)) > MAX_MAP_FILE_LENGTH) {
    return { estate: null, problems: [MAP_TOO_LARGE] };
  }

  return { estate: result.data, problems: null };
};

const describeProblem = (path: ReadonlyArray<string>) =>
  path[0] === "version"
    ? "It was made for another version of the map"
    : `“${path.join(".")}” is missing, or isn’t what it should be`;

const findRepeatedIds = (items: ReadonlyArray<{ id: string }>) => {
  const seen = new Set<string>();
  const repeated = new Set<string>();

  for (const { id } of items) {
    if (seen.has(id)) {
      repeated.add(id);
    }

    seen.add(id);
  }

  return repeated;
};
