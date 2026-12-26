import type { MarkerKind } from "@graffiti/shared/estate-map/map-file.ts";
import type { Point } from "@graffiti/shared/estate-map/shapes.ts";
import { NoteIcon, SecurityCameraIcon, ToolboxIcon } from "@phosphor-icons/react";
import type { KeyboardEvent, ReactNode } from "react";

import { getEquipmentIcon } from "../equipment/equipmentIcons.ts";

import classes from "./estate-map.module.css";

type MapShapeProps = {
  id: string;
  label: string;
  pickedId: string | null;
  onPick: (id: string) => void;
  children: ReactNode;
};

/** Something on the map that can be picked, with a pointer or the keyboard. */
export const MapShape = ({ id, label, pickedId, onPick, children }: MapShapeProps) => {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onPick(id);
    }
  };

  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={id === pickedId}
      className={classes.shape}
      onClick={() => onPick(id)}
      onKeyDown={onKeyDown}
    >
      <title>{label}</title>
      {children}
    </g>
  );
};

type UprightProps = {
  at: Point;
  /** How far the map is turned, which this turns back. */
  degrees: number;
  /** How large to draw it, against the map. */
  size: number;
  children: ReactNode;
};

/** Something drawn around a spot that stays level and readable however the map is turned and enlarged. */
export const Upright = ({ at: [x, y], degrees, size, children }: UprightProps) => (
  <g transform={`translate(${x} ${y}) rotate(${-degrees}) scale(${size})`}>{children}</g>
);

type PlaceNameProps = {
  name: string;
  /** How much room there is for it. Without enough, only pointing at the place shows its name. */
  width: number;
  height: number;
};

/** On one line where it fits, else a line for each word. */
export const PlaceName = ({ name, width, height }: PlaceNameProps) => {
  const words = name.length * LETTER_WIDTH < width ? [name] : name.split(" ");
  const longest = Math.max(...words.map(({ length }) => length));

  if (longest * LETTER_WIDTH > width || words.length * LINE_HEIGHT > height) {
    return null;
  }

  return (
    <text className={classes.placeName}>
      {words.map((word, index) => (
        <tspan
          key={`${index} ${word}`}
          x={0}
          y={4 + (index - (words.length - 1) / 2) * LINE_HEIGHT}
        >
          {word}
        </tspan>
      ))}
    </text>
  );
};

export const TowerLabel = ({ name }: { name: string }) => (
  <g className={classes.towerLabel}>
    <rect x={-31} y={-10} width="62" height="20" rx="10" />
    <text y={4}>{name}</text>
  </g>
);

type PinProps = {
  kind: MarkerKind;
  /** An equipment icon's name. */
  icon?: string | undefined;
  isOverdue: boolean;
};

export const Pin = ({ kind, icon, isOverdue }: PinProps) => {
  const KindIcon = getPinIcon({ kind, icon });

  return (
    <g className={classes.pin} data-kind={kind} data-overdue={isOverdue || undefined}>
      <circle r="11" />
      <KindIcon x={-7} y={-7} size={14} weight="fill" />
    </g>
  );
};

/** What marks it: equipment by what it is, and the rest by their kind. */
export const getPinIcon = ({ kind, icon }: Pick<PinProps, "kind" | "icon">) =>
  kind === "equipment" && icon !== undefined ? getEquipmentIcon(icon) : PIN_ICONS[kind];

export const PIN_ICONS = {
  camera: SecurityCameraIcon,
  equipment: ToolboxIcon,
  note: NoteIcon,
} as const;

const LETTER_WIDTH = 6.2;
const LINE_HEIGHT = 13;
