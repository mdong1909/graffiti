import type { TraceService, TraceSpan } from "@graffiti/charts/trace-waterfall/TraceWaterfall.tsx";
import {
  CloudIcon,
  DatabaseIcon,
  HardDrivesIcon,
  KeyIcon,
  LightningIcon,
  ShieldCheckIcon,
  TreeStructureIcon,
  WaveformIcon,
} from "@phosphor-icons/react";

/** A repeatable stream of numbers from 0 to 1, so the demos draw the same on every load. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** The services a made-up app's requests pass through. */
export const SERVICES = {
  worker: { label: "Worker", color: "grape", icon: LightningIcon },
  fate: { label: "fate", color: "indigo", icon: TreeStructureIcon },
  d1: { label: "D1", color: "orange", icon: DatabaseIcon },
  r2: { label: "R2", color: "blue", icon: HardDrivesIcon },
  kv: { label: "KV", color: "teal", icon: KeyIcon },
  room: { label: "Durable Object", color: "violet", icon: WaveformIcon },
  access: { label: "Access", color: "cyan", icon: ShieldCheckIcon },
  fetch: { label: "Fetch", color: "pink", icon: CloudIcon },
} as const satisfies Record<string, TraceService>;

export const TRACE_ID = "4bf92f3577b34da6a3ce929d0e0e4736";

/** When the request started on the wall clock. */
export const TRACE_START = Date.UTC(2026, 11, 16, 12, 46);

/** Opening a thread page: a fate request with an N+1, a large read, and a failed fetch retried. */
function buildTrace(): ReadonlyArray<TraceSpan> {
  const spans: Array<TraceSpan> = [];
  const add = (span: Omit<TraceSpan, "attributes"> & { attributes?: Record<string, string> }) =>
    spans.push({ ...span, attributes: span.attributes ?? {} });
  add({
    id: "s01",
    parent: null,
    name: "GET /threads/:thread",
    service: "worker",
    start: 0,
    end: 486,
    attributes: { "http.status": "200", "thread.id": "th_8f2c", colo: "AMS", "cpu.ms": "38" },
  });
  add({
    id: "s02",
    parent: "s01",
    name: "verify identity",
    service: "access",
    start: 1.2,
    end: 6.8,
  });
  add({
    id: "s03",
    parent: "s01",
    name: "fate request",
    service: "fate",
    start: 8.1,
    end: 462,
    attributes: { views: "ThreadPage, Viewer, Usage", fields: "214" },
  });
  add({ id: "s04", parent: "s03", name: "resolve Viewer", service: "fate", start: 9, end: 24 });
  add({
    id: "s05",
    parent: "s04",
    name: "get session",
    service: "kv",
    start: 9.6,
    end: 15.4,
    attributes: { key: "session:u_31", hit: "true" },
  });
  add({
    id: "s06",
    parent: "s04",
    name: "SELECT users",
    service: "d1",
    start: 15.9,
    end: 23.1,
    attributes: { rows: "1", "rows.read": "1" },
  });
  add({ id: "s07", parent: "s03", name: "resolve Thread", service: "fate", start: 9.4, end: 112 });
  add({
    id: "s08",
    parent: "s07",
    name: "SELECT threads",
    service: "d1",
    start: 10.2,
    end: 27.5,
    attributes: { rows: "1", "rows.read": "1" },
  });
  add({
    id: "s09",
    parent: "s07",
    name: "SELECT thread_events",
    service: "d1",
    start: 28.1,
    end: 109.6,
    attributes: { rows: "400", "rows.read": "18,212", note: "No index on (thread_id, seq)" },
  });
  add({ id: "s10", parent: "s03", name: "resolve Steps", service: "fate", start: 113, end: 236 });
  // The N+1: one query per step, one after another.
  const rand = random(7);
  let at = 114;
  for (let index = 0; index < 14; index += 1) {
    const length = 4.5 + rand() * 4;
    add({
      id: `s1${String(index).padStart(2, "0")}`,
      parent: "s10",
      name: "SELECT tool_calls",
      service: "d1",
      start: at,
      end: at + length,
      attributes: { rows: String(1 + Math.floor(rand() * 6)), "step.seq": String(212 + index * 3) },
    });
    at += length + 0.7 + rand() * 1.2;
  }
  add({
    id: "s20",
    parent: "s03",
    name: "resolve Transcript",
    service: "fate",
    start: 113.5,
    end: 398,
  });
  add({
    id: "s21",
    parent: "s20",
    name: "get events/th_8f2c/0412",
    service: "r2",
    start: 115,
    end: 301,
    attributes: { bytes: "2.4 MB", note: "One large event, read whole" },
  });
  add({
    id: "s22",
    parent: "s20",
    name: "snapshot",
    service: "room",
    start: 116,
    end: 151,
    attributes: { room: "ThreadRoom th_8f2c", subscribers: "3" },
  });
  add({
    id: "s23",
    parent: "s20",
    name: "GET hosts/h_dl9/status",
    service: "fetch",
    start: 152,
    end: 191,
    error: "503 from the host relay",
    attributes: { attempt: "1" },
  });
  add({
    id: "s24",
    parent: "s20",
    name: "GET hosts/h_dl9/status",
    service: "fetch",
    start: 212,
    end: 236,
    attributes: { attempt: "2" },
  });
  add({
    id: "s25",
    parent: "s20",
    name: "parse transcript",
    service: "worker",
    start: 302,
    end: 396,
    attributes: { events: "400", "cpu.ms": "21" },
  });
  add({ id: "s26", parent: "s03", name: "resolve Usage", service: "fate", start: 399, end: 460 });
  add({
    id: "s27",
    parent: "s26",
    name: "SELECT usage_readings",
    service: "d1",
    start: 400,
    end: 452,
    attributes: { rows: "168", "rows.read": "9,040" },
  });
  add({ id: "s28", parent: "s26", name: "get limits", service: "kv", start: 452.5, end: 458 });
  add({
    id: "s29",
    parent: "s01",
    name: "render page",
    service: "worker",
    start: 463,
    end: 484,
    attributes: { "html.bytes": "84 KB" },
  });
  return spans;
}

export const TRACE_SPANS: ReadonlyArray<TraceSpan> = buildTrace();

/**
 * A batch import of 600 threads, each with its reads and writes: about 12,000 spans, the size
 * people will throw at a waterfall.
 */
export function buildBigTrace(): ReadonlyArray<TraceSpan> {
  const rand = random(42);
  const root: TraceSpan = {
    id: "b0",
    parent: null,
    name: "POST /imports/:import",
    service: "worker",
    start: 0,
    end: 0,
    attributes: { threads: "600" },
  };
  const spans: Array<TraceSpan> = [root];
  let at = 4;
  for (let batch = 0; batch < 600; batch += 1) {
    const id = `b${batch + 1}`;
    const start = at;
    const kids: Array<TraceSpan> = [];
    let inner = start + 0.4;
    const steps = 16 + Math.floor(rand() * 8);
    for (let step = 0; step < steps; step += 1) {
      const service =
        (["d1", "d1", "r2", "kv", "d1", "room"] as const)[Math.floor(rand() * 6)] ?? "d1";
      const length = service === "r2" ? 3 + rand() * 9 : 0.6 + rand() * 2.4;
      const failed = rand() < 0.004;
      kids.push({
        id: `${id}-${step}`,
        parent: id,
        name:
          service === "r2"
            ? "put events"
            : service === "kv"
              ? "get limits"
              : service === "room"
                ? "notify"
                : "INSERT thread_events",
        service,
        start: inner,
        end: inner + length,
        error: failed ? "Timed out" : undefined,
        attributes: {},
      });
      inner += length + rand() * 0.6;
    }
    spans.push(
      {
        id,
        parent: "b0",
        name: `import thread ${batch + 1}`,
        service: "fate",
        start,
        end: inner + 0.3,
        attributes: {},
      },
      ...kids,
    );
    at = inner + 0.5 + rand() * 1.5;
  }
  spans[0] = { ...root, end: at + 2 };
  return spans;
}
