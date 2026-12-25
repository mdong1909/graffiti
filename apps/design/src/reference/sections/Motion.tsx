import { Placeholder, PlaceholderText } from "@graffiti/ui/loading/Placeholder";
import { StatusIcon } from "@graffiti/ui/StatusIcon";
import { Avatar, Button, Loader, Stack, Text } from "@mantine/core";
import { useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import { SceneSwap } from "../../app/client/tour/SceneSwap.tsx";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

import classes from "./Motion.module.css";

const FROM = "packages/ui/src/theme/motion.css";

const DURATIONS = [
  {
    token: "--graffiti-duration-fast",
    value: "120ms",
    use: "Hovers, color changes, and small fades",
  },
  {
    token: "--graffiti-duration-open",
    value: "180ms",
    use: "A surface opening: a floating panel, the sidebar widening",
  },
  {
    token: "--graffiti-duration-base",
    value: "240ms",
    use: "Overlays and panels fading in or out",
  },
  {
    token: "--graffiti-duration-move",
    value: "420ms",
    use: "Moving to a new place, like the tour’s spotlight",
  },
  {
    token: "--graffiti-delay-appear",
    value: "150ms",
    use: "How long placeholders wait before showing",
  },
  {
    token: "--graffiti-delay-busy",
    value: "300ms",
    use: "How long a pressed button waits before it looks busy, so a quick action never flashes it",
  },
  {
    token: "--graffiti-duration-glide",
    value: "90ms",
    use: "Someone else’s cursor or caret easing between their updates",
  },
  {
    token: "--graffiti-duration-fold",
    value: "240ms",
    use: "A cursor’s tag folding to its avatar once its person stops",
  },
] as const;

const EASINGS = [
  { token: "--graffiti-ease", use: "Plain fades" },
  {
    token: "--graffiti-ease-settle",
    use: "Quick start, long soft landing: the tour and first run",
  },
  { token: "--graffiti-ease-enter", use: "Items arriving in a list or grid" },
  { token: "--graffiti-ease-sweep", use: "Back and forth or across: the header sweep, the beckon" },
  { token: "--graffiti-ease-snap", use: "Snapping into place: a mark striking" },
] as const;

type Preset = {
  name: string;
  use: string;
  /** Plays forever, so it needs no Replay. */
  loops?: boolean;
  demo: (run: number) => ReactNode;
};

const PRESETS: ReadonlyArray<Preset> = [
  {
    name: "appear",
    use: "A placeholder fading in after a short wait, so a quick load never flashes it.",
    demo: (run) => (
      <Stack key={run} gap={6} w={180}>
        {[100, 80, 60].map((width) => (
          <Bar
            key={width}
            width={`${width}%`}
            style={{ animation: "var(--graffiti-motion-appear)" }}
          />
        ))}
      </Stack>
    ),
  },
  {
    name: "appear-after-open",
    use: "The same fade, waiting for the surface it sits in to open, so it never shows clipped: the sidebar’s Customize controls.",
    demo: (run) => (
      <Bar
        key={run}
        width="180px"
        style={{ animation: "var(--graffiti-motion-appear-after-open)" }}
      />
    ),
  },
  {
    name: "fade",
    use: "An overlay or a surface fading in at once, with nothing moving.",
    demo: (run) => (
      <Bar key={run} width="180px" style={{ animation: "var(--graffiti-motion-fade)" }} />
    ),
  },
  {
    name: "enter",
    use: "Content arriving: fades in while rising 6px, or --graffiti-enter-distance.",
    demo: (run) => (
      <Box key={run} style={{ animation: "var(--graffiti-motion-enter)" }}>
        <Text size="sm">Namey McFakerson</Text>
        <Text size="xs" c="dimmed">
          Example wiki page
        </Text>
      </Box>
    ),
  },
  {
    name: "scene-in",
    use: "One scene giving way to the next, through SceneSwap: the incoming rises in just after the outgoing leaves with scene-out. Under reduced motion both still fade.",
    demo: (run) => (
      <div style={{ display: "grid" }}>
        <SceneSwap scene={String(run % 2)} className={classes.sceneCell}>
          <Text size="sm">{run % 2 ? "Connect your tools" : "Before you connect"}</Text>
        </SceneSwap>
      </div>
    ),
  },
  {
    name: "pop-in",
    use: "A surface opened from a control, like a floating panel: grows from 0.96 about its transform-origin, the control’s side, as it fades in, and pop-out shrinks it back faster. Under reduced motion both only fade.",
    demo: (run) => (
      <Bar
        key={run}
        width="180px"
        style={{ animation: "var(--graffiti-motion-pop-in)", transformOrigin: "top right" }}
      />
    ),
  },
  {
    name: "pulse",
    use: "A slow fade while something waits, for a placeholder that isn’t a skeleton bone.",
    loops: true,
    demo: () => (
      <Stack gap={6} w={180}>
        <Bar width="100%" style={{ animation: "var(--graffiti-motion-pulse)" }} />
        <Bar width="70%" style={{ animation: "var(--graffiti-motion-pulse)" }} />
      </Stack>
    ),
  },
  {
    name: "sweep",
    use: "A highlight crossing its track while something loads. --graffiti-sweep-to sets how far it travels.",
    loops: true,
    demo: () => (
      <div
        style={{
          position: "relative",
          width: 180,
          height: 3,
          overflow: "hidden",
          borderRadius: "var(--mantine-radius-xs)",
          background: "var(--mantine-color-default-border)",
        }}
      >
        <div
          style={{
            width: "30%",
            height: "100%",
            background:
              "linear-gradient(90deg, transparent, var(--mantine-primary-color-filled), transparent)",
            animation: "var(--graffiti-motion-sweep)",
          }}
        />
      </div>
    ),
  },
  {
    name: "sweep-out",
    use: "The same, leaving a point and growing as it goes: the header’s sweep, which starts under the logo’s dot. --graffiti-sweep-from sets where it starts.",
    loops: true,
    demo: () => (
      <div
        style={{
          position: "relative",
          width: 180,
          height: 3,
          overflow: "hidden",
          borderRadius: "var(--mantine-radius-xs)",
          background: "var(--mantine-color-default-border)",
        }}
      >
        <div
          style={{
            width: "30%",
            height: "100%",
            transformOrigin: "left",
            background:
              "linear-gradient(90deg, transparent, var(--mantine-primary-color-filled), transparent)",
            animation: "var(--graffiti-motion-sweep-out)",
          }}
        />
      </div>
    ),
  },
  {
    name: "shimmer",
    use: "One soft light crossing every placeholder at once while content loads. The shared placeholders already use it.",
    loops: true,
    demo: () => (
      <Placeholder>
        <Text size="sm" w={180}>
          <PlaceholderText width="100%" />
          <PlaceholderText width="70%" />
        </Text>
      </Placeholder>
    ),
  },
  {
    name: "sway",
    use: "Side to side, like a tree in a breeze: the loader. Under reduced motion it sways slowly and less instead of stopping.",
    loops: true,
    demo: () => <Loader />,
  },
  {
    name: "orbit",
    use: "Round and round at a steady speed: a live StatusIcon’s ring. Under reduced motion it turns slowly instead of stopping.",
    loops: true,
    demo: () => <StatusIcon color="blue" live label="Working" />,
  },
  {
    name: "breathe",
    use: "An idle loop: a slow, small swell, like something asleep.",
    loops: true,
    demo: () => (
      <div
        className="graffiti-round"
        style={{
          width: 28,
          height: 28,
          borderRadius: "50%",
          background: "var(--mantine-primary-color-filled)",
          animation: "var(--graffiti-motion-breathe)",
        }}
      />
    ),
  },
  {
    name: "beckon",
    use: "Asks to be clicked: the border glows in --graffiti-beckon-color, pulses three times, then holds a soft glow. Take it off once it’s answered.",
    demo: (run) => <Beckoning key={run} animation="var(--graffiti-motion-beckon)" />,
  },
  {
    name: "beckon-loop",
    use: "The same pulse, never settling, while a card beside it waits on an answer.",
    loops: true,
    demo: () => <Beckoning animation="var(--graffiti-motion-beckon-loop)" />,
  },
  {
    name: "beckon-quiet",
    use: "The same, quieter: two gentle pulses and a thinner glow.",
    demo: (run) => <Beckoning key={run} animation="var(--graffiti-motion-beckon-quiet)" />,
  },
  {
    name: "highlight",
    use: "The item an address names, like a comment a notification links to, lit as it opens and fading back. Comments and posts get it from usePermalinkTarget.",
    demo: (run) => (
      <Text
        key={run}
        size="sm"
        style={{
          borderRadius: "var(--mantine-radius-sm)",
          animation: "var(--graffiti-motion-highlight)",
        }}
      >
        Looks good to me.
      </Text>
    ),
  },
  {
    name: "press",
    use: "Someone else’s pointer clicking something that changes the page: down to 80% from its tip and back. Only presence draws it.",
    demo: (run) => <PressingPointer key={run} />,
  },
  {
    name: "ripple",
    use: "Where someone else clicked: one ring in their color grows and fades. Under reduced motion it stays at half size and fades.",
    demo: (run) => (
      <span
        key={run}
        style={{
          display: "inline-block",
          width: 36,
          height: 36,
          borderRadius: "50%",
          cornerShape: "round",
          border: "1.5px solid var(--mantine-color-violet-6)",
          background: "color-mix(in srgb, var(--mantine-color-violet-6) 14%, transparent)",
          animation: "var(--graffiti-motion-ripple)",
        }}
      />
    ),
  },
  {
    name: "leave",
    use: "Someone leaving who’s here: their avatar fades while it shrinks.",
    demo: (run) => (
      <span key={run} style={{ display: "inline-flex", animation: "var(--graffiti-motion-leave)" }}>
        <Avatar size={28} name="Namey McFakerson" color="initials" />
      </span>
    ),
  },
  {
    name: "hop",
    use: "Is typing’s dots, each ball and its shadow hopping in turn, staggered with animation-delay. Still under reduced motion.",
    loops: true,
    demo: () => <Hops />,
  },
];

/** A pointer pressing once, scaled from its tip, as someone else's click looks. */
function PressingPointer() {
  return (
    <svg width={24} height={30} viewBox="0 0 16 21" aria-hidden style={{ overflow: "visible" }}>
      <path
        d="M3 2 L15.9 9.8 L9.1 10.2 L6.9 16.6 Z"
        fill="var(--mantine-color-violet-6)"
        stroke="var(--mantine-color-white)"
        strokeWidth={1.6}
        strokeLinejoin="round"
        style={{
          transformOrigin: "3px 2px",
          animation: "var(--graffiti-motion-press)",
          animationDelay: "200ms",
        }}
      />
    </svg>
  );
}

/** Three balls hopping in turn over their shadows. */
function Hops() {
  return (
    <span style={{ display: "inline-flex", alignItems: "flex-end", gap: 4, height: 16 }}>
      {[0, 140, 280].map((delay) => (
        <span
          key={delay}
          style={{
            position: "relative",
            width: "var(--graffiti-hop-size)",
            height: "var(--graffiti-hop-size)",
          }}
        >
          <span
            style={{
              position: "absolute",
              insetInline: "10%",
              bottom: -2,
              height: 2,
              borderRadius: "50%",
              background: "light-dark(rgb(0 0 0 / 0.18), rgb(0 0 0 / 0.5))",
              animation: "var(--graffiti-motion-hop-shadow)",
              animationDelay: `${delay}ms`,
            }}
          />
          <span
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "50%",
              cornerShape: "round",
              background: "var(--mantine-color-dimmed)",
              animation: "var(--graffiti-motion-hop)",
              animationDelay: `${delay}ms`,
            }}
          />
        </span>
      ))}
    </span>
  );
}

function Box({ children, style }: { children: ReactNode; style: CSSProperties }) {
  return <div style={style}>{children}</div>;
}

function Bar({ width, style }: { width: string; style: CSSProperties }) {
  return (
    <div
      style={{
        width,
        height: 10,
        borderRadius: "var(--mantine-radius-xs)",
        background: "light-dark(var(--mantine-color-gray-3), var(--mantine-color-dark-4))",
        ...style,
      }}
    />
  );
}

function Beckoning({ animation }: { animation: string }) {
  return (
    <Avatar size={30} radius="md" color="plum" style={{ animation }}>
      NM
    </Avatar>
  );
}

/** A dot crossing a track when `on`, with the given `transition`. */
function Track({ on, transition }: { on: boolean; transition: string }) {
  return (
    <div
      style={{
        position: "relative",
        width: 200,
        height: 12,
        borderRadius: "var(--mantine-radius-md)",
        background: "light-dark(var(--mantine-color-gray-1), var(--mantine-color-dark-6))",
      }}
    >
      <div
        className="graffiti-round"
        style={{
          position: "absolute",
          width: 12,
          height: 12,
          borderRadius: "50%",
          background: "var(--mantine-primary-color-filled)",
          translate: on ? "188px 0" : "0 0",
          transition,
        }}
      />
    </div>
  );
}

function PlayButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button size="compact-xs" variant="default" onClick={onClick} w="fit-content">
      {children}
    </Button>
  );
}

/** A dot crossing its track with `transition`, and the button that sends it across. */
function TransitionCell({ transition, use }: { transition: string; use: string }) {
  const [on, setOn] = useState(false);
  return (
    <Stack gap={8}>
      <Track on={on} transition={transition} />
      <Text size="xs" c="dimmed">
        {use}
      </Text>
      <PlayButton onClick={() => setOn((value) => !value)}>Play</PlayButton>
    </Stack>
  );
}

/** One preset playing, with Replay for those that end. */
function PresetCell({ preset }: { preset: Preset }) {
  const [run, setRun] = useState(0);
  return (
    <Stack gap={8}>
      <div style={{ minHeight: 44, display: "flex", alignItems: "center", paddingLeft: 4 }}>
        {preset.demo(run)}
      </div>
      <Text size="xs" c="dimmed">
        {preset.use}
      </Text>
      {!preset.loops && <PlayButton onClick={() => setRun((n) => n + 1)}>Replay</PlayButton>}
    </Stack>
  );
}

/** The motion tokens and presets from `@graffiti/ui`'s theme, each playing live. */
export function Motion() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Motion"
        description="Named durations, easings, and animation presets. Use a preset before writing an animation by hand: each one already handles reduced motion, which the device asks for or the person picks in Appearance."
        entries={["Durations", "Easings", "Presets"]}
      />
      <Entry
        name="Durations"
        from={FROM}
        imports="transition: opacity var(--graffiti-duration-base) var(--graffiti-ease)"
        purpose="How long a transition takes. Under reduced motion, moves take no time. Where Mantine wants a number, MOTION_MS from @graffiti/ui/theme/theme.ts holds the same durations."
        insteadOf="a duration in milliseconds"
      >
        {DURATIONS.map(({ token, value, use }) => (
          <Variant key={token} label={`${token}, ${value}`}>
            <TransitionCell
              transition={`translate var(${token}) var(--graffiti-ease-settle)`}
              use={use}
            />
          </Variant>
        ))}
      </Entry>
      <Entry
        name="Easings"
        from={FROM}
        imports="transition: translate var(--graffiti-duration-move) var(--graffiti-ease-settle)"
        purpose="The curve a transition follows. Each plays over one second here so its shape shows."
        insteadOf="a cubic-bezier of your own"
      >
        {EASINGS.map(({ token, use }) => (
          <Variant key={token} label={token}>
            <TransitionCell transition={`translate 1s var(${token})`} use={use} />
          </Variant>
        ))}
      </Entry>
      <Entry
        name="Presets"
        from={FROM}
        imports="animation: var(--graffiti-motion-enter)"
        purpose="Whole animation values. Under reduced motion each lands on its last frame at once, and loops stop. Any prefers-reduced-motion query follows the Motion setting too: Reduce turns it on and Full turns it off, whatever the device says. Code that animates checks useReducedMotion or prefersReducedMotion from @graffiti/ui/theme/reducedMotion.ts, never the media query."
        insteadOf="keyframes of your own"
      >
        {PRESETS.map((preset) => (
          <Variant key={preset.name} label={`--graffiti-motion-${preset.name}`}>
            <PresetCell preset={preset} />
          </Variant>
        ))}
      </Entry>
    </Stack>
  );
}
