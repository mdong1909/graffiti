import type { Estate, Marker, MarkerKind, Place, Stack, Tower } from "./map-file.ts";
import { isInside } from "./shapes.ts";
import type { Point } from "./shapes.ts";

export type Picked =
  | { kind: "stack"; id: string; name: string; stack: Stack; tower: Tower }
  | { kind: "tower"; id: string; name: string; tower: Tower }
  | { kind: "place"; id: string; name: string; place: Place }
  | { kind: "marker"; id: string; name: string; marker: ShownMarker };

/** A marker with what it's called. */
export type ShownMarker = Marker & {
  label: string;
  summary?: string | undefined;
  /** An equipment icon's name. */
  icon?: string | undefined;
  /** Where what it marks opens. */
  href?: string | undefined;
  /** Its servicing should have been done by now. */
  isOverdue: boolean;
};

/** An item that can be put on the map. Another tool keeps them, and says how each stands. */
export type EquipmentItem = {
  id: string;
  name: string;
  /** What to say under its name, such as where it is. */
  summary?: string | undefined;
  /** An equipment icon's name. */
  icon?: string | undefined;
  /** Where it opens in the tool that keeps it. */
  href?: string | undefined;
  isOverdue: boolean;
  /** One that can't be put on the map any more, but keeps its name if it's already there. */
  isPast?: boolean | undefined;
};

export const describeMarker = (
  marker: Marker,
  equipment: ReadonlyArray<EquipmentItem> = [],
): ShownMarker => {
  switch (marker.kind) {
    case "camera":
      return { ...marker, label: marker.name ?? "Camera", summary: marker.note, isOverdue: false };
    case "note":
      return { ...marker, label: marker.note ?? "Note", isOverdue: false };
    case "equipment": {
      const item = equipment.find(({ id }) => id === marker.equipmentId);

      return {
        ...marker,
        label: item?.name ?? "Equipment",
        summary: item?.summary,
        icon: item?.icon,
        href: item?.href,
        isOverdue: item?.isOverdue === true,
      };
    }
  }
};

/** The items that aren't on the map yet, and the one being changed. */
export const listEquipmentToAdd = (
  equipment: ReadonlyArray<EquipmentItem>,
  markers: ReadonlyArray<Pick<Marker, "equipmentId">>,
  currentId: string | undefined,
) => {
  const placed = new Set(markers.map(({ equipmentId }) => equipmentId));

  return equipment.filter(({ id, isPast }) => id === currentId || (!isPast && !placed.has(id)));
};

export const MARKER_KINDS: Record<MarkerKind, { name: string; plural: string }> = {
  camera: { name: "Camera", plural: "Cameras" },
  equipment: { name: "Equipment", plural: "Equipment" },
  note: { name: "Note", plural: "Notes" },
};

/** As lists and menus name them. */
export const MARKER_KIND_ORDER: ReadonlyArray<MarkerKind> = ["note", "equipment", "camera"];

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
