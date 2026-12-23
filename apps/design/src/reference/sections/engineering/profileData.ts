import type {
  Profile,
  ProfileFrame,
  ProfileFunction,
  ProfilePackage,
} from "@graffiti/charts/flame-chart/profile.ts";

// Made-up CPU profiles for the profile charts' demos: a Worker answering GET /threads/:thread,
// sampled every 0.1 ms. The functions, files, and timings are invented.

/** A repeatable stream of numbers from 0 to 1 (mulberry32), so the demos draw the same on every load. */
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

const PACKAGES: ReadonlyArray<ProfilePackage> = [
  { id: "app", label: "App", color: "grape" },
  { id: "fate", label: "fate", color: "orange" },
  { id: "react", label: "React", color: "blue" },
  { id: "runtime", label: "Runtime", color: "teal" },
  { id: "gc", label: "Garbage collection", color: "violet" },
];

const FUNCTION_LIST: ReadonlyArray<readonly [name: string, file: string | null, pack: string]> = [
  ["fetch", "worker.ts:12", "app"],
  ["handleRequest", "router.ts:48", "app"],
  ["threadPage", "pages/threads/[thread].tsx:31", "app"],
  ["readEvent", "events.ts:1402", "app"],
  ["readLargeEvent", "events.ts:1431", "app"],
  ["decodeEvent", "events.ts:1450", "app"],
  ["fetchHostStatus", "hosts/relay.ts:77", "app"],
  ["throwRelayError", "hosts/relay.ts:102", "app"],
  ["groupSteps", "transcript/steps.ts:22", "app"],
  ["readStepsCache", "transcript/cache.ts:12", "app"],
  ["parseTranscript", "transcript/parse.ts:88", "app"],
  ["tokenizeMarkdown", "markdown/tokenize.ts:140", "app"],
  ["highlightCode", "markdown/highlight.ts:61", "app"],
  ["fate.handle", "fate/server.ts:210", "fate"],
  ["resolveView", "fate/resolve.ts:77", "fate"],
  ["resolveViewer", "fate/views.ts:41", "fate"],
  ["resolveThread", "fate/views.ts:118", "fate"],
  ["resolveSteps", "fate/views.ts:164", "fate"],
  ["resolveTranscript", "fate/views.ts:203", "fate"],
  ["resolveUsage", "fate/views.ts:250", "fate"],
  ["selectFields", "fate/select.ts:40", "fate"],
  ["serialize", "fate/wire.ts:19", "fate"],
  ["renderToReadableStream", "react-dom/server.js:5120", "react"],
  ["renderElement", "react-dom/server.js:3988", "react"],
  ["Shell", "Shell.tsx:24", "react"],
  ["ThreadPage", "ThreadPage.tsx:57", "react"],
  ["Transcript", "Transcript.tsx:102", "react"],
  ["StepRow", "StepRow.tsx:33", "react"],
  ["Markdown", "Markdown.tsx:18", "react"],
  ["UsageMeter", "UsageMeter.tsx:29", "react"],
  ["JSON.parse", null, "runtime"],
  ["JSON.stringify", null, "runtime"],
  ["TextDecoder.decode", null, "runtime"],
  ["RegExp.exec", null, "runtime"],
  ["D1Database.prepare", null, "runtime"],
  ["R2Object.arrayBuffer", null, "runtime"],
  ["Array.map", null, "runtime"],
  ["(garbage collector)", null, "gc"],
];

const FUNCTIONS = {
  ...Object.fromEntries(
    FUNCTION_LIST.map(([name, file, pack]) => [
      name,
      {
        ...(file !== null && { file }),
        package: pack,
        ...(name === "throwRelayError" && { error: true }),
      },
    ]),
  ),
  "(idle)": { idle: true },
} satisfies Record<string, ProfileFunction>;

/** The trace span a function's time belongs to, in the request the trace demo shows. */
const SPAN_BY_FUNCTION = new Map([
  ["fetch", "s01"],
  ["fate.handle", "s03"],
  ["resolveViewer", "s04"],
  ["resolveThread", "s07"],
  ["resolveSteps", "s10"],
  ["resolveTranscript", "s20"],
  ["readLargeEvent", "s21"],
  ["parseTranscript", "s25"],
  ["resolveUsage", "s26"],
  ["renderToReadableStream", "s29"],
]);

type Call = readonly [fn: string, self: number, children?: ReadonlyArray<Call>];

/**
 * Which run: the one before the transcript's large event grew, the slow one, and the one after
 * its fix (one cached query for every step, a cheaper parse, a slower highlighter, and the relay
 * no longer failing).
 */
type ProfileVersion = "previous" | "before" | "after";

interface RunShape {
  readonly steps: number;
  readonly parse: number;
  readonly decode: number;
  readonly highlight: number;
  readonly highlights: number;
  readonly rows: number;
  readonly relayFails: boolean;
}

const RUNS: Record<ProfileVersion, RunShape> = {
  previous: {
    steps: 14,
    parse: 1.4,
    decode: 0.5,
    highlight: 0.25,
    highlights: 4,
    rows: 9,
    relayFails: false,
  },
  before: {
    steps: 14,
    parse: 5.6,
    decode: 1.4,
    highlight: 0.25,
    highlights: 4,
    rows: 9,
    relayFails: true,
  },
  after: {
    steps: 0,
    parse: 1.2,
    decode: 0.6,
    highlight: 0.5,
    highlights: 4,
    rows: 9,
    relayFails: false,
  },
};

/** One request's calls, each with its own time in milliseconds and what it called. */
function script(run: RunShape, rand: () => number): ReadonlyArray<Call> {
  const j = (ms: number) => Math.round(ms * 0.65 * (0.85 + rand() * 0.3) * 100) / 100;
  const entry = (...children: ReadonlyArray<Call>): Call => [
    "fetch",
    j(0.1),
    [["handleRequest", j(0.15), [["fate.handle", j(0.1), [["resolveView", j(0.1), children]]]]]],
  ];
  const idle = (ms: number): Call => ["(idle)", j(ms)];
  const steps: Array<Call> =
    run.steps === 0
      ? [
          entry([
            "resolveSteps",
            j(0.3),
            [
              ["readStepsCache", j(0.2)],
              ["D1Database.prepare", j(0.3)],
              ["decodeEvent", j(0.4), [["JSON.parse", j(0.9)]]],
              ["groupSteps", j(0.4)],
            ],
          ]),
        ]
      : Array.from({ length: run.steps }, (_, at): Array<Call> => [
          entry([
            "resolveSteps",
            j(0.15),
            [
              ["D1Database.prepare", j(0.25)],
              ["decodeEvent", j(0.15), [["JSON.parse", j(0.2)]]],
              ...(at === run.steps - 1 ? [["groupSteps", j(0.4)] as Call] : []),
            ],
          ]),
          idle(0.3),
        ]).flat();
  const highlight = (count: number): ReadonlyArray<Call> =>
    Array.from({ length: count }, (): Call => [
      "highlightCode",
      j(run.highlight),
      [["RegExp.exec", j(run.highlight * 1.3)]],
    ]);
  const relay: ReadonlyArray<Call> = run.relayFails
    ? [
        ["fetchHostStatus", j(0.3), [["throwRelayError", j(0.4)]]],
        ["fetchHostStatus", j(0.3)],
      ]
    : [["fetchHostStatus", j(0.3)]];
  return [
    [
      "fetch",
      j(0.3),
      [
        [
          "handleRequest",
          j(0.4),
          [
            ["threadPage", j(0.2)],
            [
              "fate.handle",
              j(0.3),
              [
                ["selectFields", j(0.8), [["Array.map", j(0.4)]]],
                [
                  "resolveView",
                  j(0.2),
                  [
                    ["resolveViewer", j(0.3), [["D1Database.prepare", j(0.2)]]],
                    ["resolveThread", j(0.2), [["D1Database.prepare", j(0.3)]]],
                  ],
                ],
              ],
            ],
          ],
        ],
      ],
    ],
    idle(2.2),
    entry([
      "resolveThread",
      j(0.3),
      [
        ["readEvent", j(0.4), [["decodeEvent", j(0.5), [["JSON.parse", j(3.4)]]]]],
        ["Array.map", j(0.6)],
      ],
    ]),
    idle(1.1),
    ...steps,
    ["(garbage collector)", j(1.2)],
    idle(1.6),
    entry([
      "resolveTranscript",
      j(0.3),
      [
        [
          "readLargeEvent",
          j(0.2),
          [
            ["R2Object.arrayBuffer", j(0.4)],
            ["TextDecoder.decode", j(run.decode)],
            ["decodeEvent", j(0.3), [["JSON.parse", j(run.parse)]]],
          ],
        ],
        ...relay,
        [
          "parseTranscript",
          j(0.6),
          [
            ["tokenizeMarkdown", j(1.1), [["RegExp.exec", j(0.9)], ...highlight(run.highlights)]],
            ["groupSteps", j(0.4), [["Array.map", j(0.3)]]],
          ],
        ],
      ],
    ]),
    ["(garbage collector)", j(2.1)],
    entry([
      "resolveUsage",
      j(0.3),
      [
        ["D1Database.prepare", j(0.3)],
        ["Array.map", j(0.5)],
      ],
    ]),
    idle(0.8),
    [
      "fetch",
      j(0.2),
      [
        ["fate.handle", j(0.1), [["serialize", j(0.3), [["JSON.stringify", j(1.8)]]]]],
        [
          "renderToReadableStream",
          j(0.4),
          [
            [
              "renderElement",
              j(0.3),
              [
                ["Shell", j(0.4)],
                [
                  "ThreadPage",
                  j(0.3),
                  [
                    ["UsageMeter", j(0.3)],
                    [
                      "Transcript",
                      j(0.5),
                      Array.from({ length: run.rows }, (_, at): Call => [
                        "StepRow",
                        j(0.25),
                        at % 3 === 0
                          ? [
                              [
                                "Markdown",
                                j(0.3),
                                [["tokenizeMarkdown", j(0.4), highlight(at === 0 ? 2 : 1)]],
                              ],
                            ]
                          : [],
                      ]),
                    ],
                  ],
                ],
              ],
            ],
          ],
        ],
      ],
    ],
    ["(garbage collector)", j(0.9)],
  ];
}

/** Calls laid out in time, and when the last one ends. */
interface LaidOutCalls {
  readonly frames: Array<ProfileFrame>;
  readonly end: number;
}

/** Lays calls out in time: each call's own time is split before, between, and after its children. */
function layOut(requests: ReadonlyArray<ReadonlyArray<Call>>, withSpans: boolean): LaidOutCalls {
  const frames: Array<ProfileFrame> = [];
  let relayCalls = 0;
  const place = (
    call: Call,
    start: number,
    depth: number,
    parent: number | null,
    parentSpan: string | null,
  ): number => {
    const [fn, self, kids = []] = call;
    const span = withSpans
      ? fn === "fetchHostStatus"
        ? relayCalls++ === 0
          ? "s23"
          : "s24"
        : (SPAN_BY_FUNCTION.get(fn) ?? parentSpan)
      : null;
    const id = frames.length;
    frames.push({ fn, start, end: start, depth, parent, span });
    const gap = self / (kids.length + 1);
    let at = start + gap;
    for (const kid of kids) {
      at = place(kid, at, depth + 1, id, span) + gap;
    }
    frames[id] = { fn, start, end: at, depth, parent, span };
    return at;
  };
  let at = 0;
  for (const calls of requests) {
    for (const call of calls) {
      at = place(call, at, 0, null, null);
    }
  }
  return { frames, end: at };
}

function oneRequest(version: ProfileVersion, seed: number): Profile {
  const { frames } = layOut([script(RUNS[version], seeded(seed))], true);
  return { frames, functions: FUNCTIONS, packages: PACKAGES };
}

/** The slow request, the one before it, and the one after its fix. */
export const PROFILE = oneRequest("before", 38);
export const PREVIOUS_PROFILE = oneRequest("previous", 37);
export const PROFILE_AFTER = oneRequest("after", 39);

/** How many samples the load test's profile holds. */
export const LOAD_TEST_SAMPLES = 120_000;
const SAMPLE_MS = 0.1;
const loadTests = new Map<ProfileVersion, Profile>();

/**
 * A load test's worth of the same page, 120,000 samples, made the first time it's asked for and
 * kept: each request a little different in steps, highlights, and the large event's size.
 */
export function loadTestProfile(version: ProfileVersion): Profile {
  const known = loadTests.get(version);
  if (known) {
    return known;
  }
  const base = RUNS[version];
  const rand = seeded(version === "before" ? 1038 : version === "after" ? 1039 : 1037);
  const requests: Array<ReadonlyArray<Call>> = [];
  for (let ms = 0; ms < LOAD_TEST_SAMPLES * SAMPLE_MS;) {
    const shape: RunShape = {
      ...base,
      steps: base.steps === 0 ? 0 : 6 + Math.floor(rand() * 14),
      parse: base.parse * (0.5 + rand()),
      highlights: 1 + Math.floor(rand() * 6),
      rows: 4 + Math.floor(rand() * 11),
      relayFails: rand() < 0.15,
    };
    const calls = script(shape, rand);
    requests.push(calls);
    ms += layOut([calls], false).end;
  }
  const profile: Profile = {
    frames: layOut(requests, false).frames,
    functions: FUNCTIONS,
    packages: PACKAGES,
  };
  loadTests.set(version, profile);
  return profile;
}
