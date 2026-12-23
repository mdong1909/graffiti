import type { ChartColor } from "../core/paint.ts";

/** What a heap object is, as a heap snapshot tells them apart. */
export type HeapObjectKind = "root" | "object" | "array" | "closure" | "string" | "code" | "native";

/**
 * An object in a heap snapshot and the objects it keeps alive: its own size, and what freeing it
 * would free, itself and everything only it holds.
 */
export interface HeapObject {
  readonly id: string;
  /** Its constructor or type: "Map", "Session", "(closure)", "(GC roots)". */
  readonly name: string;
  readonly kind: HeapObjectKind;
  /** How its parent holds it: a property, an index, a closure's variable ("cache", "[412]"). */
  readonly edge?: string | undefined;
  /** Its own size in bytes. */
  readonly shallow: number;
  /** Its size and everything only it keeps alive, in bytes. */
  readonly retained: number;
  /** The objects it keeps alive. */
  readonly children?: ReadonlyArray<HeapObject> | undefined;
}

/** How each kind of object looks, and its name in the key. */
export const HEAP_KINDS: Readonly<
  Record<HeapObjectKind, { readonly label: string; readonly color: ChartColor }>
> = {
  root: { label: "GC root", color: "gray" },
  object: { label: "Object", color: "blue" },
  array: { label: "Array", color: "teal" },
  closure: { label: "Closure", color: "grape" },
  string: { label: "String", color: "orange" },
  code: { label: "Code", color: "indigo" },
  native: { label: "Native", color: "pink" },
};

/** Every kind, in the key's order. */
export const HEAP_OBJECT_KINDS: ReadonlyArray<HeapObjectKind> = [
  "root",
  "object",
  "array",
  "closure",
  "string",
  "code",
  "native",
];

const SORTED = new WeakMap<HeapObject, ReadonlyArray<HeapObject>>();

/** An object's children, the one retaining most first. */
export function heapChildren(object: HeapObject): ReadonlyArray<HeapObject> {
  const known = SORTED.get(object);
  if (known) {
    return known;
  }
  const sorted = (object.children ?? []).toSorted((a, b) => b.retained - a.retained);
  SORTED.set(object, sorted);
  return sorted;
}

/** Every object by its id, with the object that holds it, or null for a root. */
export interface HeapIndex {
  readonly objects: ReadonlyMap<string, HeapObject>;
  readonly parents: ReadonlyMap<string, string | null>;
  /** The largest shallow size of any object, for the shallow bars' scale. */
  readonly largestShallow: number;
  /** The roots' retained sizes together: the whole heap the tree covers. */
  readonly total: number;
}

/** Indexes a tree of heap objects. */
export function indexHeap(roots: ReadonlyArray<HeapObject>): HeapIndex {
  const objects = new Map<string, HeapObject>();
  const parents = new Map<string, string | null>();
  let largestShallow = 0;
  const stack: Array<[HeapObject, string | null]> = roots.map((root) => [root, null]);
  for (let entry = stack.pop(); entry; entry = stack.pop()) {
    const [object, parent] = entry;
    objects.set(object.id, object);
    parents.set(object.id, parent);
    largestShallow = Math.max(largestShallow, object.shallow);
    for (const child of object.children ?? []) {
      stack.push([child, object.id]);
    }
  }
  const total = roots.reduce((sum, root) => sum + root.retained, 0);
  return { objects, parents, largestShallow, total };
}

/** The objects from a root down to `id`, `id` last: the chain that keeps it alive. */
export function pathToRoot(index: HeapIndex, id: string): Array<HeapObject> {
  const path: Array<HeapObject> = [];
  for (let at: string | null | undefined = id; at; at = index.parents.get(at)) {
    const object = index.objects.get(at);
    if (!object) {
      break;
    }
    path.push(object);
  }
  return path.reverse();
}

/**
 * A path as code would reach it: the edges joined, indexes in brackets and properties after dots,
 * from the first object that isn't a root ("globalThis.cache.entries[412].buffer").
 */
export function retainerPath(path: ReadonlyArray<HeapObject>): string {
  const held = path.filter((object) => object.kind !== "root");
  return held
    .map((object, at) => {
      if (at === 0 || object.edge === undefined) {
        return object.edge ?? object.name;
      }
      return object.edge.startsWith("[") ? object.edge : `.${object.edge}`;
    })
    .join("");
}

/**
 * Every object with children collapsed but the heaviest path: from each root, down the child
 * retaining most, to where most of the heap goes. What the tree opens on.
 */
export function heaviestPathOpen(roots: ReadonlyArray<HeapObject>): Set<string> {
  const open = new Set<string>();
  for (let object = roots.toSorted((a, b) => b.retained - a.retained)[0]; object;) {
    open.add(object.id);
    object = heapChildren(object)[0];
  }
  const collapsed = new Set<string>();
  const stack = [...roots];
  for (let object = stack.pop(); object; object = stack.pop()) {
    if ((object.children?.length ?? 0) > 0) {
      if (!open.has(object.id)) {
        collapsed.add(object.id);
      }
      stack.push(...(object.children ?? []));
    }
  }
  return collapsed;
}

/**
 * Where most of the heap goes: the deepest object down the heaviest path that still retains half
 * of `total` or more, or undefined when no object but a root does.
 */
export function heaviestHolder(
  roots: ReadonlyArray<HeapObject>,
  total: number,
): HeapObject | undefined {
  let holder: HeapObject | undefined;
  for (let object = roots.toSorted((a, b) => b.retained - a.retained)[0]; object;) {
    if (object.retained * 2 < total) {
      break;
    }
    if (object.kind !== "root") {
      holder = object;
    }
    object = heapChildren(object)[0];
  }
  return holder;
}
