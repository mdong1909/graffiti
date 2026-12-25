import type { MarkerKind } from "@graffiti/shared/estate-map/map-file.ts";
import type { Point } from "@graffiti/shared/estate-map/shapes.ts";
import { NoteIcon, SecurityCameraIcon, ToolboxIcon } from "@phosphor-icons/react";
import type { KeyboardEvent, ReactNode } from "react";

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

type PlaceNameProps = {
  at: Point;
  name: string;
  /** How much room there is for it. Without enough, only pointing at the place shows its name. */
  width: number;
  height: number;
};

/** On one line where it fits, else a line for each word. */
export const PlaceName = ({ at: [x, y], name, width, height }: PlaceNameProps) => {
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
          x={x}
          y={y + 4 + (index - (words.length - 1) / 2) * LINE_HEIGHT}
        >
          {word}
        </tspan>
      ))}
    </text>
  );
};

type TowerLabelProps = {
  at: Point;
  name: string;
};

export const TowerLabel = ({ at: [x, y], name }: TowerLabelProps) => (
  <g className={classes.towerLabel}>
    <rect x={x - 31} y={y - 10} width="62" height="20" rx="10" />
    <text x={x} y={y + 4}>
      {name}
    </text>
  </g>
);

type PinProps = {
  at: Point;
  kind: MarkerKind;
  isOverdue: boolean;
};

export const Pin = ({ at: [x, y], kind, isOverdue }: PinProps) => {
  const KindIcon = PIN_ICONS[kind];

  return (
    <g className={classes.pin} data-kind={kind} data-overdue={isOverdue || undefined}>
      <circle cx={x} cy={y} r="11" />
      <KindIcon x={x - 7} y={y - 7} size={14} weight="fill" />
    </g>
  );
};

export const PIN_ICONS = {
  camera: SecurityCameraIcon,
  equipment: ToolboxIcon,
  note: NoteIcon,
} as const;

const LETTER_WIDTH = 6.2;
const LINE_HEIGHT = 13;
