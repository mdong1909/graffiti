import type { Estate, Marker, MarkerKind, Place, Stack, Tower } from "./map-file";
import { isInside } from "./shapes";
import type { Point } from "./shapes";

export type Picked =
  | { kind: "stack"; id: string; name: string; stack: Stack; tower: Tower }
  | { kind: "tower"; id: string; name: string; tower: Tower }
  | { kind: "place"; id: string; name: string; place: Place }
  | { kind: "marker"; id: string; name: string; marker: ShownMarker };

/** A marker with what it's called, which for equipment is up to Maintenance. */
export type ShownMarker = Marker & {
  label: string;
  /** Its servicing should have been done by now. */
  isOverdue: boolean;
};

type EstateRecord = {
  /** An issue's title, and where in the place it is or how it stands. */
  issues?: ReadonlyArray<{ id: number; title: string; note: string }>;
  files?: ReadonlyArray<string>;
};

/** What the other tools know about a tower, stack or place, by its id. */
export type EstateRecords = Readonly<Record<string, EstateRecord>>;

export const MARKER_KINDS: Record<MarkerKind, { name: string; plural: string }> = {
  camera: { name: "Camera", plural: "Cameras" },
  equipment: { name: "Equipment", plural: "Equipment" },
  note: { name: "Note", plural: "Notes" },
};

export const findPicked = (
  { towers, places }: Estate,
  markers: ReadonlyArray<ShownMarker>,
  id: string | null | undefined,
): Picked | null => {
  for (const tower of towers) {
    if (tower.id === id) {
      return { kind: "tower", id, name: tower.name, tower };
    }

    const stack = tower.stacks.find((each) => each.id === id);

    if (stack) {
      return { kind: "stack", id: stack.id, name: `Stack ${stack.number}`, stack, tower };
    }
  }

  const place = places.find((each) => each.id === id);

  if (place) {
    return { kind: "place", id: place.id, name: place.name, place };
  }

  const marker = markers.find((each) => each.id === id);

  return marker ? { kind: "marker", id: marker.id, name: marker.label, marker } : null;
};

/** Every point drawn on any floor, for a view that holds all of it. */
export const listPoints = ({ floors, towers, places, markers }: Estate) => [
  ...[...floors, ...places, ...towers.flatMap(({ stacks }) => stacks)].flatMap(
    ({ outline }) => outline,
  ),
  ...towers.flatMap(({ cores = [], labelAt }) => [...cores.flat(), ...(labelAt ? [labelAt] : [])]),
  ...markers.map(({ at }) => at),
];

/** The floor to show for what's picked. Towers stand on the first. */
export const findFloorId = (estate: Estate, picked: Picked) => {
  switch (picked.kind) {
    case "place":
      return picked.place.floorId;
    case "marker":
      return picked.marker.floorId;
    default:
      return estate.floors[0]?.id;
  }
};

/** What a point on a floor is in: a place, else a stack. */
const findPlaceAt = (estate: Estate, floorId: string, at: Point) => {
  const place = estate.places.findLast(
    (each) => each.floorId === floorId && isInside(at, each.outline),
  );

  if (place) {
    return place.id;
  }

  if (floorId !== estate.floors[0]?.id) {
    return undefined;
  }

  return estate.towers.flatMap(({ stacks }) => stacks).find(({ outline }) => isInside(at, outline))
    ?.id;
};

/**
 * What a marker belongs to once it's put at a point. It keeps its tower and level while it stays inside
 * that tower, and otherwise takes whatever is at the point, or nothing.
 */
export const findSpot = (
  estate: Estate,
  { placeId, level }: Pick<Marker, "placeId" | "level">,
  floorId: string,
  at: Point,
): Pick<Marker, "placeId" | "level"> => {
  const foundId = findPlaceAt(estate, floorId, at);

  if (foundId === placeId) {
    return { placeId, level };
  }

  const tower = estate.towers.find(
    ({ id, stacks }) => id === placeId || stacks.some((stack) => stack.id === placeId),
  );
  const isInStack = tower?.stacks.some(({ id }) => id === foundId) === true;
  const isInCore =
    foundId === undefined &&
    floorId === estate.floors[0]?.id &&
    tower?.cores?.some((core) => isInside(at, core)) === true;

  if (!tower || !(isInStack || isInCore)) {
    return { placeId: foundId, level: undefined };
  }

  return { placeId: placeId === tower.id || isInCore ? tower.id : foundId, level };
};

/** The markers at a tower, stack or place. A tower's include those of its stacks. */
export const findMarkersAt = (markers: ReadonlyArray<ShownMarker>, picked: Picked) => {
  const ids = new Set([picked.id]);

  if (picked.kind === "tower") {
    picked.tower.stacks.forEach(({ id }) => ids.add(id));
  }

  return markers.filter(({ placeId }) => placeId !== undefined && ids.has(placeId));
};

export const countHomes = (stacks: ReadonlyArray<Stack>) =>
  stacks.reduce((count, { firstLevel, lastLevel }) => count + lastLevel - firstLevel + 1, 0);

/** "#03-08": the level, then the stack. */
export const getUnitNumber = (stack: Stack, level: number) =>
  `#${String(level).padStart(2, "0")}-${stack.number}`;

/** Which of the map's colours a type of home has. */
export const getTypeColor = ({ homeTypes }: Estate, typeId: string) =>
  homeTypes.findIndex(({ id }) => id === typeId) % TYPE_COLORS;

const TYPE_COLORS = 8;
