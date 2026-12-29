import { useEstatePull } from "@graffiti/client/useEstatePull.ts";
import type { Growth, Tree } from "@graffiti/client/useEstatePull.ts";
import type { ReactNode, RefObject } from "react";

import { GraffitiLogo } from "./GraffitiLogo.tsx";
import { GraffitiMarkFoliage } from "./GraffitiMark.tsx";

import classes from "./FloweringWordmark.module.css";

export const FloweringWordmark = ({
  heading,
  enabled,
  preview,
  onSnapBack,
  children,
}: {
  heading: RefObject<HTMLDivElement | null>;
  enabled: boolean;
  preview?: { tree: Tree } | undefined;
  onSnapBack?: (() => void) | undefined;
  children: (growth?: Growth) => ReactNode;
}) => children(useEstatePull(heading, enabled, preview, onSnapBack));

export const FloweringLogo = ({ growth, className }: { growth: Growth; className?: string }) => {
  const layout = planter(growth.depth);
  return (
    <GraffitiLogo
      className={className}
      letterOffset={layout.letterOffset}
      mark={
        <>
          {layout.frame}
          <g data-crown="" transform={layout.crownTransform}>
            <g
              key={growth.tree}
              className={classes.canopy}
              data-bloomed={growth.hasBloomed || undefined}
            >
              <GraffitiMarkFoliage />
              <Bloom {...growth} />
            </g>
          </g>
        </>
      }
    />
  );
};

const line = {
  stroke: "currentColor",
  strokeWidth: 4,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  fill: "none",
} as const;
const ease = (n: number) => {
  const t = Math.min(1, Math.max(0, n));
  return t * t * (3 - 2 * t);
};

const planter = (depth: number) => {
  const open = ease(depth / 0.23);
  const grow = Math.max(0, (depth - 0.1) / 0.9);
  const lift = ease(depth / 0.4);
  const center = ease((depth - 0.26) / 0.62);
  const x = 32 - 193 * center;
  const y = 41 - 78 * lift - 65 * grow - 24 * open * (1 - grow);
  const scale = 1 + 10 * grow;
  return {
    letterOffset: 11 * center,
    crownTransform: `translate(${x} ${y}) scale(${scale}) translate(-32 -41)`,
    frame: (
      <g {...line} transform={`translate(${x} ${-78 * lift})`}>
        {[-1, 1].map((side) => (
          <path
            key={side}
            transform={`scale(${side} 1)`}
            d={`M${24 - 14 * open} 59 L${24 + 3 * open} ${28 - 4 * open} C${24 + 5 * open} ${14.75 + 7 * open} ${13.25 + 4 * open} ${4 + 18 * open} ${35 * open} ${4 + 18 * open}`}
          />
        ))}
        <path d="M-10 59H10" />
        <path d={`M${-28 * open} 22H${28 * open}`} opacity={open} />
        <path
          strokeWidth={4 + grow * 3}
          d={`M0 ${59 - 37 * open}V${y + 78 * lift + 6 - 12 * open}`}
        />
        <path
          opacity={grow}
          d={`M0 12Q${60 * grow} 4 ${84 * grow} ${y + 78 * lift - 12} M0 3Q${-67 * grow} -3 ${-89 * grow} ${y + 78 * lift - 12}`}
        />
      </g>
    ),
  };
};

const Bloom = ({ tree, depth }: Growth) => (
  <>
    {tree === "Wisteria" ? (
      <Wisteria depth={depth} />
    ) : (
      buds.map(([x, y], i) => {
        const start =
          tree === "Cherry"
            ? 0.24 + (37 - y) * 0.025
            : tree === "Sunflower"
              ? 0.24 + i * 0.058
              : 0.23 + (x - 20) * 0.016;
        const size = reveal(depth, start);
        if (!size) {
          return null;
        }
        const fruit = tree === "Citrus" && i % 3 !== 0 ? reveal(depth, 0.61 + (x - 20) * 0.009) : 0;
        return (
          <g
            key={`${x}-${y}`}
            data-bud=""
            transform={`translate(${x} ${y}) scale(${size * (i % 3 === 0 ? 0.78 : 1)})`}
          >
            {tree === "Sunflower" ? (
              <Sunflower progress={size} />
            ) : (
              <>
                <g transform={`scale(${1 - fruit}) rotate(${i * 41 + size * 35})`}>
                  <Blossom pink={tree === "Cherry"} open={size} />
                </g>
                {fruit > 0 && (
                  <g transform={`scale(${fruit})`}>
                    <Fruit />
                  </g>
                )}
              </>
            )}
          </g>
        );
      })
    )}
    {tree === "Cherry" && depth > 0.62 && (
      <g opacity={reveal(depth, 0.62)}>
        {petals.map(([x, y], i) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <g className={classes.drift} style={{ animationDelay: `-${i * 0.47}s` }}>
              <path
                d="M0 0Q-1.5-1.8-.25-2l.25.35L.3-2Q1.6-1.7 0 0"
                fill={i % 2 ? "#ff99b6" : "#ffd1db"}
              />
            </g>
          </g>
        ))}
      </g>
    )}
    {depth > 0.46 && (
      <g opacity={reveal(depth, 0.46)}>
        {tree === "Citrus" ? (
          <Bird x={18} y={26.1} fromLeft />
        ) : (
          <Bee
            pace={3.9}
            stops={
              tree === "Wisteria"
                ? [tassels[1], tassels[0], tassels[3]]
                : tree === "Cherry"
                  ? [buds[9], buds[1], buds[8]]
                  : [buds[1], buds[2], buds[0]]
            }
          />
        )}
      </g>
    )}
    {depth > 0.64 && (
      <g opacity={reveal(depth, 0.64)}>
        {tree === "Sunflower" ? (
          <Bee fromRight pace={4.4} stops={[buds[4], buds[3], buds[5]]} />
        ) : (
          <Bird x={29} y={14.6} fromLeft={tree === "Cherry"} />
        )}
      </g>
    )}
    {depth > 0.81 && (
      <g opacity={reveal(depth, 0.81)}>
        {tree === "Cherry" ? (
          <Bird x={45} y={25.6} />
        ) : (
          <Bee
            pace={3.55}
            fromRight
            stops={
              tree === "Wisteria"
                ? [tassels[5], tassels[4], tassels[2]]
                : tree === "Citrus"
                  ? [buds[6], buds[0], buds[3]]
                  : [buds[6], buds[7], buds[8]]
            }
          />
        )}
      </g>
    )}
  </>
);

const Blossom = ({ pink, open }: { pink: boolean; open: number }) => (
  <>
    {[0, 72, 144, 216, 288].map((angle) => (
      <path
        key={angle}
        transform={`rotate(${angle}) scale(${0.4 + 0.6 * open} 1)`}
        d="M0 0C-1.6-.9-1.5-2.9-.35-2.9L0-2.5.35-2.9C1.5-2.9 1.6-.9 0 0"
        fill={pink ? "#ffd2df" : "#fffcef"}
      />
    ))}
    <circle r=".97" fill={pink ? "#f881a4" : "#ffce56"} />
    <circle r=".52" fill={pink ? "#fff1c1" : "#f59d32"} />
  </>
);

const Sunflower = ({ progress }: { progress: number }) => (
  <g transform={`rotate(${(1 - progress) * 125})`}>
    <g className={classes.sun}>
      {rays.map((angle) => (
        <path
          key={angle}
          transform={`rotate(${angle})`}
          d="M0-.7Q-1.2-2.2 0-3.15Q1.2-2.2 0-.7"
          fill={angle % 60 ? "#ffb32e" : "#ffe372"}
        />
      ))}
    </g>
    <circle r="1.3" fill="#804221" />
    <circle r=".85" stroke="#f7ad36" strokeDasharray=".24 .29" strokeWidth=".28" />
  </g>
);

const Wisteria = ({ depth }: { depth: number }) => (
  <>
    {tassels.map(([x, y, length], i) => {
      const progress = ease((depth - 0.23 - i * 0.045) / 0.32);
      if (!progress) {
        return null;
      }
      return (
        <g key={x} data-bud="" transform={`translate(${x} ${y})`}>
          <g className={classes.sway} style={{ animationDelay: `-${i * 0.32}s` }}>
            <path d={`M0 0v${length * progress}`} stroke="#d3e6b2" strokeWidth=".2" />
            {florets.map((n) => {
              const size = ease(progress * 5 - n * 0.5) * (1 - n * 0.062);
              return (
                <g
                  key={n}
                  transform={`translate(0 ${(length * n) / 8}) scale(${n % 2 ? -size : size} ${size})`}
                >
                  <path
                    d="M0 0Q3.6-.8 1.7 2Q-.1 2 0 0"
                    fill={n < 3 ? "#b99af7" : n < 6 ? "#d4baff" : "#f1e4ff"}
                  />
                  <path d="M0 0Q1.9 1 .25 2.1Q-.65 1.6 0 0" fill="#9775dc" />
                </g>
              );
            })}
          </g>
        </g>
      );
    })}
  </>
);

const rays = Array.from({ length: 12 }, (_, i) => i * 30);
const florets = Array.from({ length: 9 }, (_, i) => i);
const tassels = [
  [31, 16, 9],
  [26, 20, 10],
  [37, 20, 8],
  [21, 27, 10],
  [33, 27, 11],
  [42, 26, 9],
  [16, 32, 8],
  [27, 32, 11],
  [46, 32, 8],
  [38, 33, 10],
  [22, 36, 9],
  [43, 37, 7],
] as const;
const petals = [
  [20, 29],
  [26, 23],
  [43, 29],
  [36, 21],
  [17, 34],
  [48, 33],
  [29, 32],
] as const;

const Fruit = () => (
  <>
    <path d="M0 0q-.5-2 .5-3" stroke="#173d28" strokeWidth=".55" />
    <path d="M0-2q-2 .3-2.5-1.7Q-.3-4 0-2" fill="#c4e986" />
    <circle r="2.25" fill="#ff764b" />
    <path d="M-1.3-.3q.1-.7.7-.8" stroke="#ffe3ae" strokeLinecap="round" strokeWidth=".55" />
  </>
);

const Bird = ({ x, y, fromLeft = false }: { x: number; y: number; fromLeft?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${fromLeft ? -1 : 1} 1)`}>
    <g data-bird="" className={classes.bird}>
      <g className={classes.perched}>
        <path
          d="M-.95-1v1h-.55M.15-1v1h-.55"
          stroke="currentColor"
          strokeWidth=".28"
          strokeLinecap="round"
        />
        <g transform="translate(0 -.78)">
          <path d="M-3-2.4l-2.1-1 1 2.4Z" fill="#ffb631" />
          <path d="M-3-2.1a1.7 1.7 0 0 1 3.3-.65Q1-1 4.2-2.1L2-.6Q.9.9-1.4.4-3 .1-3-2.1" />
          <g transform="translate(-1 -.9)">
            <path className={classes.flightWing} d="M0 0Q.6-1.8 4-.7Q2.5 1.3 0 0" fill="#5b937c" />
          </g>
          <circle cx="-2" cy="-2.45" r=".33" fill="var(--bird-eye)" />
        </g>
      </g>
    </g>
  </g>
);

type Point = readonly [number, number, ...number[]];

const Bee = ({
  stops,
  pace,
  fromRight = false,
}: {
  stops: readonly [Point, Point, Point];
  pace: number;
  fromRight?: boolean;
}) => {
  const [a, b, c] = stops;
  // Wisteria coordinates mark the stem. Its first flowers hang below it.
  const visit = ([x, y, length]: Point) => `translate(${x}px, ${length ? y + 1.4 : y - 1.35}px)`;
  const route = {
    "--first": visit(a),
    "--second": visit(b),
    "--third": visit(c),
    "--approach": fromRight ? "14px" : "-14px",
    animationDuration: `${pace}s`,
    animationDelay: "280ms",
  };
  return (
    <g className={classes.route} style={route}>
      <g data-bee="" className={classes.bee}>
        <g className={classes.wings} fill="#f7fffe" stroke="#8cb1a9" strokeWidth=".18">
          <ellipse cx=".65" cy="-1.1" rx=".75" ry="1.45" transform="rotate(24)" />
          <ellipse cx="-.65" cy="-1.1" rx=".75" ry="1.45" transform="rotate(-24)" />
        </g>
        <ellipse rx="1.8" ry="1.22" fill="#17281e" />
        <path d="M-.85-.85V.85M.38-.95V.95" stroke="#ffca42" strokeWidth=".7" />
      </g>
    </g>
  );
};
const reveal = (depth: number, start: number) => ease((depth - start) / 0.15);

// Clockwise from the middle for the sunflower opening sequence.
const buds = [
  [35, 29],
  [27, 30],
  [24, 24],
  [29, 19],
  [37, 23],
  [45, 29],
  [42, 34],
  [33, 36],
  [27, 37],
  [20, 34],
] as const;
