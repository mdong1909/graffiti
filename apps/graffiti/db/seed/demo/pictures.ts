import { createCanvas } from "@napi-rs/canvas";
import type { SKRSContext2D } from "@napi-rs/canvas";

const WIDTH = 1600;
const HEIGHT = 1200;

/** Drawn, since a real photo would need someone's permission. */
const SCENES = {
  ramp: (context) => {
    fill(context, "#cfd8dc");
    context.fillStyle = "#8d9499";
    context.beginPath();
    context.moveTo(0, HEIGHT);
    context.lineTo(WIDTH, HEIGHT);
    context.lineTo(WIDTH, 420);
    context.closePath();
    context.fill();
    context.fillStyle = "#e8c547";
    context.fillRect(1180, 260, 60, 420);
  },
  wall: (context) => {
    fill(context, "#e9e2d0");
    context.fillStyle = "#7fa99b";
    context.fillRect(0, 0, 940, HEIGHT);
    context.fillStyle = "#6b7075";
    context.fillRect(0, 1040, WIDTH, 160);
  },
  leak: (context) => {
    fill(context, "#d9d4c7");
    context.fillStyle = "#b9b3a3";
    context.fillRect(0, 840, WIDTH, 360);

    for (const [radius, color] of [
      [330, "#c4b48c"],
      [250, "#ab9566"],
      [150, "#8d7748"],
    ] as const) {
      circle(context, { x: 800, y: 380, radius, color });
    }

    for (const [x, y] of [
      [720, 640],
      [800, 740],
      [890, 670],
    ] as const) {
      circle(context, { x, y, radius: 16, color: "#7fa8bd" });
    }
  },
  lift: (context) => {
    fill(context, "#c9c6c0");
    context.fillStyle = "#6e7278";
    context.fillRect(420, 130, 760, 950);
    context.fillStyle = "#a9afb7";
    context.fillRect(460, 170, 335, 910);
    context.fillRect(805, 170, 335, 910);
    context.fillStyle = "#f4d35e";
    context.fillRect(560, 470, 480, 240);
    write(context, { text: "OUT OF ORDER", x: 800, y: 610, size: 58, color: "#26272b" });
  },
  pool: (context) => {
    fill(context, "#bfe0ee");
    context.fillStyle = "#e6dcc6";
    context.fillRect(0, 430, WIDTH, 770);
    context.fillStyle = "#2f9fc4";
    context.fillRect(170, 540, 1260, 480);
    context.strokeStyle = "#8fd3e8";
    context.lineWidth = 10;

    for (const y of [640, 740, 840, 940]) {
      context.beginPath();
      context.moveTo(230, y);
      context.bezierCurveTo(600, y - 50, 950, y + 50, 1370, y);
      context.stroke();
    }
  },
  treadmill: (context) => {
    fill(context, "#e8e6e1");
    context.fillStyle = "#c7a77d";
    context.fillRect(0, 900, WIDTH, 300);
    context.fillStyle = "#2f3136";
    context.fillRect(330, 830, 900, 90);
    context.fillRect(1080, 330, 60, 520);
    context.fillRect(960, 290, 260, 110);
    circle(context, { x: 1090, y: 345, radius: 26, color: "#e4572e" });
  },
} satisfies Record<string, (context: SKRSContext2D) => void>;

export type Scene = keyof typeof SCENES;

/** A photo of something in the estate, as a phone sends it. */
export const takePhoto = async (scene: Scene) => {
  const canvas = createCanvas(WIDTH, HEIGHT);

  SCENES[scene](canvas.getContext("2d"));

  return new Uint8Array(await canvas.encode("jpeg", 88));
};

/** A square with someone's or something's initials, for a face or a logo. */
export const drawBadge = async (initials: string, color: string) => {
  const canvas = createCanvas(512, 512);
  const context = canvas.getContext("2d");

  context.fillStyle = color;
  context.fillRect(0, 0, 512, 512);
  write(context, { text: initials, x: 256, y: 330, size: 210, color: "#ffffff" });

  return new Uint8Array(await canvas.encode("png"));
};

const fill = (context: SKRSContext2D, color: string) => {
  context.fillStyle = color;
  context.fillRect(0, 0, WIDTH, HEIGHT);
};

const circle = (
  context: SKRSContext2D,
  { x, y, radius, color }: { x: number; y: number; radius: number; color: string },
) => {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.fill();
};

const write = (
  context: SKRSContext2D,
  { text, x, y, size, color }: { text: string; x: number; y: number; size: number; color: string },
) => {
  context.fillStyle = color;
  context.font = `bold ${size}px sans-serif`;
  context.textAlign = "center";
  context.fillText(text, x, y);
};
