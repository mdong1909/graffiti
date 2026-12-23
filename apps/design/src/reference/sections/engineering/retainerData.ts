import type { HeapObject, HeapObjectKind } from "@graffiti/charts/retainer-tree/RetainerTree.tsx";

// Two made-up heap snapshots. A notes API whose session cache never evicts, so most of the heap
// hangs off one Map, and a browser tab that keeps a closed dialog's elements alive through a
// scroll listener nobody removed. The names and sizes are invented.

/** A repeatable stream of numbers from 0 to 1 (mulberry32), so the demo draws the same on every load. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const KB = 1024;
const MB = 1024 * KB;

/** Makes heap objects with ids of their own, each retaining itself and everything under it. */
function snapshot(prefix: string) {
  let next = 0;
  return (
    kind: HeapObjectKind,
    name: string,
    edge: string | undefined,
    shallow: number,
    children: ReadonlyArray<HeapObject> = [],
  ): HeapObject => ({
    id: `${prefix}${(next += 1)}`,
    kind,
    name,
    edge,
    shallow: Math.round(shallow),
    retained: Math.round(shallow) + children.reduce((sum, child) => sum + child.retained, 0),
    children,
  });
}

function apiSnapshot(): ReadonlyArray<HeapObject> {
  const rand = seeded(2026);
  const o = snapshot("api");
  // Every signed-in session the cache was ever given: a user, a few drafts, a render buffer.
  const sessions = Array.from({ length: 36 }, (_, at) => {
    const drafts = Array.from({ length: 2 + Math.floor(rand() * 4) }, (_, draft) =>
      o("string", "String", `[${draft}]`, (4 + rand() * 60) * KB),
    );
    const heavy = at === 3 || at === 17;
    return o("object", "Session", `[${at * 53 + 12}]`, 96, [
      o("native", "ArrayBuffer", "renderBuffer", (heavy ? 7 : 1.2 + rand() * 2.4) * MB),
      o("array", "Array", "drafts", 32 + drafts.length * 8, drafts),
      o("object", "User", "user", 120, [
        o("string", "String", "email", 64),
        o("object", "Object", "preferences", 2.4 * KB),
      ]),
      o("closure", "(closure)", "onExpire", 72, [o("object", "Context", "context", 1.1 * KB)]),
    ]);
  });
  const modules = ["router", "markdown", "db", "auth", "search", "export"].map((name) =>
    o("object", "Module", `${name}.js`, 180, [
      o("object", "Object", "exports", (8 + rand() * 30) * KB, [
        o("closure", "(closure)", "default", 64, [
          o("code", "(compiled code)", "code", (40 + rand() * 120) * KB),
        ]),
      ]),
      o("string", "String", "source", (20 + rand() * 90) * KB),
    ]),
  );
  return [
    o("root", "(GC roots)", undefined, 0, [
      o("object", "globalThis", undefined, 1.6 * KB, [
        o("object", "Map", "sessionCache", 80, [o("array", "Array", "table", 64 * KB, sessions)]),
        o("object", "Object", "requireCache", 4 * KB, modules),
        o("object", "Histogram", "requestDurations", 240, [
          o("native", "Float64Array", "buckets", 2.1 * MB),
        ]),
        o("object", "Pool", "dbPool", 360, [
          o("array", "Array", "idle", 96, [
            o("object", "Connection", "[0]", 2 * KB, [o("native", "Buffer", "readBuffer", 4 * MB)]),
            o("object", "Connection", "[1]", 2 * KB, [o("native", "Buffer", "readBuffer", 4 * MB)]),
          ]),
        ]),
      ]),
    ]),
    o("root", "(Stack roots)", undefined, 0, [
      o("closure", "(closure)", "handleRequest", 88, [
        o("object", "IncomingMessage", "req", 3.2 * KB, [o("string", "String", "body", 840 * KB)]),
      ]),
    ]),
    o("root", "(Compiled code)", undefined, 0, [o("code", "(code space)", undefined, 18 * MB)]),
  ];
}

/** The notes API's heap: most of it held by a session cache that never lets go. */
export const API_HEAP: ReadonlyArray<HeapObject> = apiSnapshot();

function tabSnapshot(): ReadonlyArray<HeapObject> {
  const o = snapshot("tab");
  const rows = Array.from({ length: 12 }, (_, at) =>
    o("native", "HTMLTableRowElement", `[${at}]`, 640, [
      o("string", "String", "textContent", (2 + (at % 5) * 3) * KB),
    ]),
  );
  return [
    o("root", "(Global handles)", undefined, 0, [
      o("object", "Window", undefined, 12 * KB, [
        o("object", "Document", "document", 6 * KB, [
          o("native", "HTMLBodyElement", "body", 2 * KB, [
            o("native", "HTMLElement", "main", 1.2 * KB, [
              o("string", "String", "innerHTML", 380 * KB),
            ]),
          ]),
        ]),
        o("array", "Array", "scrollListeners", 48, [
          o("closure", "(closure)", "[0]", 64, [
            o("object", "Context", "context", 220, [
              o("native", "HTMLDivElement", "dialog", 1.4 * KB, [
                o("native", "HTMLTableElement", "table", 1.1 * KB, rows),
                o("native", "HTMLImageElement", "preview", 900, [
                  o("native", "ArrayBuffer", "decoded", 6.2 * MB),
                ]),
              ]),
            ]),
          ]),
          o("closure", "(closure)", "[1]", 64, [o("object", "Context", "context", 96)]),
        ]),
        o("object", "Store", "store", 2.4 * KB, [
          o("array", "Array", "notes", 8 * KB, [o("string", "String", "[0]", 1.2 * MB)]),
        ]),
      ]),
    ]),
    o("root", "(Compiled code)", undefined, 0, [o("code", "(code space)", undefined, 4 * MB)]),
  ];
}

/** A browser tab's heap: a closed dialog kept alive by a scroll listener nobody removed. */
export const TAB_HEAP: ReadonlyArray<HeapObject> = tabSnapshot();

/** The first object, depth first, held as `edge`. */
function findHeld(roots: ReadonlyArray<HeapObject>, edge: string): HeapObject | undefined {
  for (const object of roots) {
    const found = object.edge === edge ? object : findHeld(object.children ?? [], edge);
    if (found) {
      return found;
    }
  }
  return undefined;
}

/** The decoded image the closed dialog still holds, selected in the demo. */
export const DETACHED_IMAGE = findHeld(TAB_HEAP, "decoded")?.id ?? null;
