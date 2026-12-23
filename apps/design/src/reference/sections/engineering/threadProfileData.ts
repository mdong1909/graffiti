import type {
  Profile,
  ProfileFrame,
  ProfileFunction,
  ProfilePackage,
  ProfileThread,
} from "@graffiti/charts/flame-chart/profile.ts";

// A made-up page load of a notes app in a browser: the main thread parsing, running scripts,
// hydrating, and painting, beside two workers building a search index and decoding images. The
// functions, files, and timings are invented.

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

const PACKAGES: ReadonlyArray<ProfilePackage> = [
  { id: "app", label: "App", color: "grape" },
  { id: "react", label: "React", color: "blue" },
  { id: "rendering", label: "Rendering", color: "violet" },
  { id: "runtime", label: "Runtime", color: "teal" },
  { id: "gc", label: "Garbage collection", color: "orange" },
];

const FUNCTION_LIST: ReadonlyArray<readonly [name: string, file: string | null, pack: string]> = [
  ["Parse HTML", null, "runtime"],
  ["Parse stylesheet", null, "rendering"],
  ["Evaluate script", null, "runtime"],
  ["Compile script", null, "runtime"],
  ["Recalculate style", null, "rendering"],
  ["Layout", null, "rendering"],
  ["Paint", null, "rendering"],
  ["Animation frame", null, "rendering"],
  ["Event: load", null, "runtime"],
  ["Event: click", null, "runtime"],
  ["Event: input", null, "runtime"],
  ["Timer fired", null, "runtime"],
  ["Message", null, "runtime"],
  ["JSON.parse", null, "runtime"],
  ["(garbage collector)", null, "gc"],
  ["main", "main.tsx:1", "app"],
  ["loadNotes", "notes/load.ts:22", "app"],
  ["openNote", "notes/open.ts:14", "app"],
  ["searchNotes", "search/query.ts:40", "app"],
  ["renderMarkdown", "markdown/render.ts:88", "app"],
  ["highlightCode", "markdown/highlight.ts:61", "app"],
  ["tokenize", "markdown/tokenize.ts:140", "app"],
  ["buildIndex", "search/index.worker.ts:31", "app"],
  ["stem", "search/stem.ts:9", "app"],
  ["addDocument", "search/index.worker.ts:77", "app"],
  ["decodeImage", "images/decode.worker.ts:18", "app"],
  ["resize", "images/resize.ts:42", "app"],
  ["hydrateRoot", "react-dom/client.js:2210", "react"],
  ["renderRoot", "react-dom/client.js:8840", "react"],
  ["commitRoot", "react-dom/client.js:10120", "react"],
  ["flushEffects", "react-dom/client.js:10488", "react"],
  ["App", "App.tsx:12", "react"],
  ["Sidebar", "Sidebar.tsx:20", "react"],
  ["NoteList", "NoteList.tsx:31", "react"],
  ["NoteRow", "NoteRow.tsx:8", "react"],
  ["Editor", "Editor.tsx:44", "react"],
  ["Toolbar", "Toolbar.tsx:15", "react"],
  ["Preview", "Preview.tsx:27", "react"],
];

const FUNCTIONS: Record<string, ProfileFunction> = Object.fromEntries(
  FUNCTION_LIST.map(([name, file, pack]) => [
    name,
    { ...(file !== null && { file }), package: pack },
  ]),
);

const THREADS: ReadonlyArray<ProfileThread> = [
  { id: "main", label: "Main thread", main: true },
  { id: "search", label: "Worker: search index" },
  { id: "images", label: "Worker: image decode" },
];

/** A call: its function, its own time in milliseconds, and what it called. */
type Call = readonly [fn: string, self: number, children?: ReadonlyArray<Call>];

/** The component tree a render walks: rows of notes, the editor, and its preview. */
function renderTree(rand: () => number, rows: number, scale: number): Call {
  const j = (ms: number) => ms * scale * (0.7 + rand() * 0.6);
  return [
    "renderRoot",
    j(1.2),
    [
      [
        "App",
        j(0.8),
        [
          [
            "Sidebar",
            j(0.6),
            [["NoteList", j(1.2), Array.from({ length: rows }, (): Call => ["NoteRow", j(0.45)])]],
          ],
          [
            "Editor",
            j(1.4),
            [
              ["Toolbar", j(0.7)],
              [
                "Preview",
                j(0.9),
                [
                  [
                    "renderMarkdown",
                    j(1.8),
                    [
                      ["tokenize", j(3.2)],
                      ["highlightCode", j(2.4)],
                    ],
                  ],
                ],
              ],
            ],
          ],
        ],
      ],
    ],
  ];
}

/** The style, layout, and paint after a change. */
function frameWork(rand: () => number, scale: number): ReadonlyArray<Call> {
  const j = (ms: number) => ms * scale * (0.7 + rand() * 0.6);
  return [
    ["Recalculate style", j(1.6)],
    ["Layout", j(2.4)],
    ["Paint", j(1.1)],
  ];
}

/** A task to run at `at` milliseconds on `thread`. */
interface Scheduled {
  readonly at: number;
  readonly thread: string;
  readonly call: Call;
}

function schedule(rand: () => number): Array<Scheduled> {
  const tasks: Array<Scheduled> = [];
  const main = (at: number, call: Call) => tasks.push({ at, thread: "main", call });
  main(4, ["Parse HTML", 6, [["Parse stylesheet", 3.5]]]);
  main(22, [
    "Evaluate script",
    2,
    [
      ["Compile script", 9],
      ["main", 4, [["hydrateRoot", 3, [renderTree(rand, 40, 1.6)]]]],
    ],
  ]);
  main(96, ["Animation frame", 0.4, frameWork(rand, 2.2)]);
  main(132, [
    "Event: load",
    1,
    [
      [
        "loadNotes",
        6,
        [
          ["JSON.parse", 46],
          ["(garbage collector)", 9],
        ],
      ],
      ["commitRoot", 5, [["flushEffects", 8, [renderTree(rand, 60, 1.2)]]]],
      ["(garbage collector)", 14],
    ],
  ]);
  for (let at = 330; at < 900; at += 16.7) {
    main(at + rand() * 2, ["Animation frame", 0.3, frameWork(rand, 0.5 + rand() * 0.6)]);
    if (rand() < 0.25) {
      main(at + 6 + rand() * 4, ["Timer fired", 0.6 + rand() * 2, [["NoteRow", 0.8 + rand()]]]);
    }
  }
  main(940, [
    "Event: click",
    0.6,
    [
      [
        "openNote",
        3,
        [
          ["renderRoot", 2, [renderTree(rand, 12, 1)]],
          [
            "renderMarkdown",
            6,
            [
              ["tokenize", 22],
              ["highlightCode", 41],
            ],
          ],
        ],
      ],
    ],
  ]);
  main(1058, ["Animation frame", 0.4, frameWork(rand, 1.8)]);
  for (let at = 1200; at < 1700; at += 90 + rand() * 60) {
    main(at, ["Event: input", 0.5, [["searchNotes", 2 + rand() * 6, [["Message", 0.4]]]]]);
  }
  main(1760, [
    "Event: input",
    0.5,
    [
      [
        "searchNotes",
        9,
        [
          ["stem", 12],
          ["JSON.parse", 18],
        ],
      ],
      ["renderRoot", 2, [renderTree(rand, 30, 0.9)]],
      ["(garbage collector)", 11],
    ],
  ]);
  main(1850, ["Animation frame", 0.4, frameWork(rand, 1.4)]);
  // The search worker builds its index while the page hydrates, then answers queries.
  for (let at = 150; at < 760; at += 30 + rand() * 20) {
    tasks.push({
      at,
      thread: "search",
      call: [
        "Message",
        0.4,
        [
          [
            "buildIndex",
            1.5,
            Array.from({ length: 4 + Math.floor(rand() * 5) }, (): Call => [
              "addDocument",
              0.8 + rand(),
              [
                ["tokenize", 1.2 + rand() * 2],
                ["stem", 0.6 + rand()],
              ],
            ]),
          ],
          ...(rand() < 0.3 ? [["(garbage collector)", 2 + rand() * 3] as Call] : []),
        ],
      ],
    });
  }
  for (let at = 1205; at < 1800; at += 90 + rand() * 60) {
    tasks.push({
      at: at + 4,
      thread: "search",
      call: ["Message", 0.3, [["searchNotes", 3 + rand() * 5, [["stem", 1 + rand()]]]]],
    });
  }
  // Images decode as their rows scroll in.
  for (let at = 280; at < 1900; at += 70 + rand() * 160) {
    tasks.push({
      at,
      thread: "images",
      call: ["Message", 0.3, [["decodeImage", 4 + rand() * 9, [["resize", 2 + rand() * 4]]]]],
    });
  }
  return tasks.sort((a, b) => a.at - b.at);
}

/** Lays calls out in time: each call's own time is split before, between, and after its children. */
function layOut(tasks: ReadonlyArray<Scheduled>): Array<ProfileFrame> {
  const frames: Array<ProfileFrame> = [];
  const place = (
    call: Call,
    start: number,
    depth: number,
    parent: number | null,
    thread?: string,
  ): number => {
    const [fn, self, kids = []] = call;
    const id = frames.length;
    frames.push({ fn, start, end: start, depth, parent });
    const gap = self / (kids.length + 1);
    let at = start + gap;
    for (const kid of kids) {
      at = place(kid, at, depth + 1, id) + gap;
    }
    frames[id] = { fn, start, end: at, depth, parent, ...(thread !== undefined && { thread }) };
    return at;
  };
  const free = new Map<string, number>();
  for (const task of tasks) {
    const start = Math.max(task.at, free.get(task.thread) ?? 0);
    free.set(task.thread, place(task.call, start, 0, null, task.thread) + 0.5);
  }
  return frames;
}

/** A page load of the notes app, on its main thread and two workers. */
export const PAGE_LOAD_PROFILE: Profile = {
  frames: layOut(schedule(seeded(2026))),
  functions: FUNCTIONS,
  packages: PACKAGES,
  threads: THREADS,
};
