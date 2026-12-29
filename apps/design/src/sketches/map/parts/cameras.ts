import type { BadgeTone } from "@graffiti/ui/Badge";

import { KESTREL_WITH_EQUIPMENT } from "./kestrel-gardens";

/** What a made-up camera's picture is drawn as. */
export type Scene = "gate" | "pool" | "playground" | "lobby" | "ramp" | "bays";

/** What the picture shows happening. */
export type Happening = "person" | "vehicle" | "item" | "none";

export type Camera = {
  id: string;
  name: string;
  scene: Scene;
  /** When it stopped sending, for one that has. */
  offlineSince?: string | undefined;
};

export type MomentKind = "safety" | "security" | "upkeep" | "highlight";

export type Moment = {
  id: string;
  cameraId: string;
  kind: MomentKind;
  title: string;
  /** What the AI saw, in a sentence. */
  detail: string;
  time: string;
  /** Null when there is no video, as for a camera that went offline. */
  clipLength: string | null;
  happening: Happening;
};

const SCENES: Readonly<Record<string, Scene>> = {
  "camera-gate": "gate",
  "camera-pool": "pool",
  "camera-playground": "playground",
  "camera-tower-1": "lobby",
  "camera-ramp": "ramp",
  "camera-lobby-5": "lobby",
  "camera-bays": "bays",
};

const OFFLINE: Readonly<Record<string, string>> = { "camera-bays": "13:52" };

/** The cameras on the made-up estate's map. */
export const CAMERAS: ReadonlyArray<Camera> = (KESTREL_WITH_EQUIPMENT?.markers ?? []).flatMap(
  ({ id, kind, name }) =>
    kind === "camera"
      ? [{ id, name: name ?? "Camera", scene: SCENES[id] ?? "bays", offlineSince: OFFLINE[id] }]
      : [],
);

export const findCamera = (id: string | null) => CAMERAS.find((camera) => camera.id === id);

export const MOMENT_KINDS: Record<MomentKind, { name: string; tone: BadgeTone }> = {
  safety: { name: "Safety", tone: "danger" },
  security: { name: "Security", tone: "warning" },
  upkeep: { name: "Upkeep", tone: "info" },
  highlight: { name: "Highlight", tone: "neutral" },
};

/** Newest first. Nobody is named or recognised: each says only what can be seen. */
export const MOMENTS: ReadonlyArray<Moment> = [
  {
    id: "bay-offline",
    cameraId: "camera-bays",
    kind: "security",
    title: "Camera stopped sending",
    detail: "Nothing has come from this camera since 13:52. The recorder is still online.",
    time: "13:52",
    clipLength: null,
    happening: "none",
  },
  {
    id: "mattress",
    cameraId: "camera-lobby-5",
    kind: "upkeep",
    title: "Mattress left by the lift",
    detail: "A large item has been in front of the lift for 40 minutes.",
    time: "11:20",
    clipLength: "0:24",
    happening: "item",
  },
  {
    id: "van",
    cameraId: "camera-gate",
    kind: "highlight",
    title: "Van with ladders arrived",
    detail: "A white van came in through the gate and stopped by the guard house.",
    time: "09:05",
    clipLength: "0:18",
    happening: "vehicle",
  },
  {
    id: "ramp-blocked",
    cameraId: "camera-ramp",
    kind: "upkeep",
    title: "Car stopped on the ramp",
    detail: "A car stood on the ramp for 6 minutes, with others waiting behind it.",
    time: "08:41",
    clipLength: "0:31",
    happening: "vehicle",
  },
  {
    id: "pool-night",
    cameraId: "camera-pool",
    kind: "safety",
    title: "Someone in the pool after closing",
    detail: "One person was in the water at 02:14. The pool closes at 22:00.",
    time: "02:14",
    clipLength: "0:42",
    happening: "person",
  },
];

const isUrgent = ({ kind }: Moment) => kind === "safety";

/** What someone should look at, with anyone's safety first. */
export const NEEDS_A_LOOK = [
  ...MOMENTS.filter(isUrgent),
  ...MOMENTS.filter((moment) => !isUrgent(moment) && moment.kind !== "highlight"),
];

/** What is only nice to know. */
export const HIGHLIGHTS = MOMENTS.filter(({ kind }) => kind === "highlight");
