import type { CSSProperties } from "react";

import classes from "./EstatePlan.module.css";

type EstatePlanProps = {
  /** The trees added to it, in the order they were planted. */
  planted?: ReadonlyArray<PlanTree> | undefined;
};

/**
 * An estate from straight above, as an architect draws it: faint lines behind a page, clear of its middle
 * column. It's one size on every screen, so a narrow one shows its middle. `EstateBackdrop` draws it.
 */
export function EstatePlan({ planted = [] }: EstatePlanProps) {
  return (
    <svg viewBox="-1200 0 2400 900" className={classes.plan}>
      <path d={ROADS} className={classes.road} />
      <path d={ROADS} className={classes.roadInside} />
      <path d={PATHS} className={classes.path} />

      {BLOCKS.map(({ x, y, turn, shape }) => (
        <g key={`${x} ${y}`} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <path d={SHAPES[shape].walls} className={classes.block} />
          <path d={SHAPES[shape].roof} className={classes.detail} />
        </g>
      ))}

      <path d={POOL} className={classes.water} />
      <path d={COURTS} className={classes.detail} />

      {TREES.map(({ x, y, radius }) => (
        <g key={`${x} ${y}`} transform={`translate(${x} ${y})`}>
          <circle r={radius} className={classes.crown} />
          <circle r="1.5" className={classes.trunk} />
        </g>
      ))}

      {planted.map(({ x, y, radius }) => (
        <g key={`${x} ${y}`}>
          <circle r="3" className={classes.seed} style={getSeedStyle(x, y)} />
          <g transform={`translate(${x} ${y})`}>
            <g className={classes.planted} data-planted>
              <circle r={radius} className={classes.crown} />
              <circle r="1.5" className={classes.trunk} />
            </g>
          </g>
        </g>
      ))}
    </svg>
  );
}

export type PlanTree = {
  x: number;
  y: number;
  radius: number;
};

type SeedStyle = CSSProperties & Record<"--seed-x" | "--seed-y", string>;

const getSeedStyle = (x: number, y: number): SeedStyle => ({
  "--seed-x": `${x}px`,
  "--seed-y": `${y}px`,
});

const ROADS = [
  "M-1200 210C-900 190 -760 250 -560 226S-190 148 0 158S420 206 620 218S940 160 1200 196",
  "M-560 226C-600 420 -540 620 -590 900",
  "M620 218C590 420 650 620 600 900",
  "M-300 0C-320 70 -290 120 -330 178",
  "M330 0C350 70 310 130 345 184",
].join("");

const PATHS = [
  "M-1200 90C-1000 60 -800 120 -640 96S-420 30 -316 60",
  "M338 70C460 30 600 110 760 84S1040 40 1200 80",
  "M-575 420C-740 400 -860 470 -1200 430",
  "M612 440C760 410 900 480 1200 446",
  "M-575 660C-760 690 -900 640 -1200 676",
  "M620 676C780 650 940 710 1200 670",
  "M-200 0C-160 50 -220 100 -170 154",
  "M210 0C170 50 230 110 180 164",
].join("");

const SHAPES = {
  bar: {
    walls: "M-52 -17H52V17H-52Z",
    roof: "M-44 -9H44V9H-44ZM-8 -9V9M8 -9V9",
  },
  corner: {
    walls: "M-46 -46H46V-14H-14V46H-46Z",
    roof: "M-38 -38H38V-22H-22V38H-38ZM-38 -22H-22V-38",
  },
  tower: {
    walls: "M-30 -14H-14V-30H14V-14H30V14H14V30H-14V14H-30Z",
    roof: "M-10 -10H10V10H-10ZM-10 -10L10 10M10 -10L-10 10",
  },
};

type Block = {
  x: number;
  y: number;
  turn: number;
  shape: keyof typeof SHAPES;
};

const BLOCKS: ReadonlyArray<Block> = [
  { x: -1090, y: 146, turn: 4, shape: "bar" },
  { x: -930, y: 144, turn: 8, shape: "tower" },
  { x: -780, y: 166, turn: 12, shape: "bar" },
  { x: -900, y: 44, turn: 6, shape: "bar" },
  { x: -720, y: 44, turn: -4, shape: "tower" },
  { x: -560, y: 146, turn: -6, shape: "corner" },
  { x: -430, y: 120, turn: -8, shape: "tower" },
  { x: 440, y: 150, turn: 8, shape: "tower" },
  { x: 560, y: 150, turn: 96, shape: "corner" },
  { x: 720, y: 142, turn: -10, shape: "bar" },
  { x: 700, y: 36, turn: 6, shape: "tower" },
  { x: 880, y: 22, turn: -6, shape: "bar" },
  { x: 900, y: 122, turn: -8, shape: "tower" },
  { x: 1070, y: 128, turn: 6, shape: "bar" },
  { x: -690, y: 320, turn: 90, shape: "corner" },
  { x: -840, y: 330, turn: 2, shape: "bar" },
  { x: -1020, y: 330, turn: 0, shape: "tower" },
  { x: -680, y: 540, turn: 0, shape: "tower" },
  { x: -840, y: 560, turn: -6, shape: "corner" },
  { x: -1030, y: 550, turn: 0, shape: "bar" },
  { x: 720, y: 326, turn: 0, shape: "corner" },
  { x: 880, y: 340, turn: 4, shape: "tower" },
  { x: 1050, y: 330, turn: 0, shape: "bar" },
  { x: 730, y: 556, turn: 90, shape: "bar" },
  { x: 880, y: 570, turn: 6, shape: "tower" },
  { x: 1050, y: 560, turn: 180, shape: "corner" },
];

const POOL =
  "M-118 110C-140 82 -96 64 -62 76S0 72 34 80S118 72 122 104S72 138 30 126S-94 142 -118 110Z";

/** Two tennis courts, each with its service lines and its net. */
const COURTS = [
  [-820, 726],
  [740, 740],
]
  .map(
    ([x, y]) =>
      `M${x} ${y}h110v56h-110ZM${x} ${(y ?? 0) + 8}h110M${x} ${(y ?? 0) + 48}h110M${(x ?? 0) + 55} ${y}v56M${(x ?? 0) + 28} ${(y ?? 0) + 8}v40M${(x ?? 0) + 82} ${(y ?? 0) + 8}v40M${(x ?? 0) + 28} ${(y ?? 0) + 28}h54`,
  )
  .join("");

const TREES: ReadonlyArray<PlanTree> = [
  [-250, 36],
  [-232, 66],
  [-250, 110],
  [-206, 136],
  [-150, 168],
  [-150, 34],
  [262, 40],
  [236, 82],
  [272, 128],
  [214, 150],
  [160, 166],
  [150, 30],
  [-370, 40],
  [-380, 164],
  [-496, 60],
  [-640, 176],
  [-850, 104],
  [-1000, 80],
  [388, 40],
  [396, 184],
  [500, 72],
  [640, 96],
  [800, 176],
  [980, 60],
  [1150, 130],
  [-640, 270],
  [-770, 270],
  [-920, 290],
  [-930, 380],
  [-630, 460],
  [-760, 460],
  [-920, 500],
  [-1130, 380],
  [-1120, 500],
  [-640, 620],
  [-940, 620],
  [660, 270],
  [810, 280],
  [960, 290],
  [950, 390],
  [670, 480],
  [800, 480],
  [970, 510],
  [1140, 390],
  [1150, 500],
  [680, 636],
  [980, 630],
].map(([x = 0, y = 0], index) => ({
  x,
  y,
  radius: 8 + ((index * 5) % 7),
}));

/**
 * On open ground, and in the middle first, so the first trees are in sight on any screen. None are where the
 * plan fades out behind the page's content (`.plan`'s mask).
 */
const PLANTING_SPOTS: ReadonlyArray<PlanTree> = [
  [-60, 92],
  [112, 10],
  [-178, 44],
  [60, 94],
  [-110, 10],
  [180, 92],
  [-128, 92],
  [4, 8],
  [384, 92],
  [-384, 100],
  [430, 40],
  [-440, 30],
  [500, 112],
  [-498, 112],
  [524, 30],
  [-540, 62],
  [-590, 40],
  [590, 64],
  [-540, 290],
  [580, 290],
  [-622, 380],
  [652, 400],
  [-544, 470],
  [576, 470],
].map(([x = 0, y = 0], index) => ({
  x,
  y,
  radius: 9 + ((index * 3) % 5),
}));

/**
 * The planted trees after one more, on a plan with this much of its width in sight: a tree out of sight
 * would look like nothing happened. None once there's no room left.
 */
export const plantTree = (
  planted: ReadonlyArray<PlanTree>,
  width: number,
): ReadonlyArray<PlanTree> => {
  const spot = PLANTING_SPOTS.find(
    (tree) => Math.abs(tree.x) + tree.radius <= width / 2 && !planted.includes(tree),
  );

  return spot ? [...planted, spot] : [];
};
