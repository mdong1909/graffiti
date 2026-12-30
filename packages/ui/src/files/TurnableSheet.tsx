import { ActionIcon, Tooltip } from "@mantine/core";
import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import { useLayoutEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";

import classes from "./TurnableSheet.module.css";

/** How far clockwise something is turned, in degrees. */
export type QuarterTurn = 0 | 90 | 180 | 270;

type TurnableSheetProps = {
  /** What its button turns, as in "Rotate page 2". */
  name: string;
  turn: QuarterTurn;
  onTurn: () => void;
  /** The width over the height it has upright. Only needed once it's turned. */
  ratio?: number;
  /** How wide it is, whichever way it's turned. */
  width: CSSProperties["width"];
  maxWidth?: CSSProperties["maxWidth"];
  /** Fills the sheet's width upright, and its height too once turned. */
  children: ReactNode;
};

/** A page or photo with a button to turn it a quarter clockwise, which stays in sight while any of it is. */
export const TurnableSheet = ({
  name,
  turn,
  onTurn,
  ratio = 1,
  width,
  maxWidth,
  children,
}: TurnableSheetProps) => {
  const isSideways = turn === 90 || turn === 270;
  const sheet = useRef<HTMLDivElement>(null);
  const shownTurn = useRef(turn);

  // Turning changes its height, which can leave another page where this one was being read.
  useLayoutEffect(() => {
    if (shownTurn.current !== turn) {
      shownTurn.current = turn;
      sheet.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [turn]);

  return (
    <div
      ref={sheet}
      className={classes.sheet}
      data-turn={turn}
      data-sideways={isSideways || undefined}
      style={{
        width,
        maxWidth,
        aspectRatio: turn === 0 ? undefined : isSideways ? 1 / ratio : ratio,
      }}
    >
      <div className={classes.content}>{children}</div>
      <div className={classes.controls}>
        <Tooltip label="Rotate">
          <ActionIcon
            className={classes.button}
            variant="default"
            aria-label={`Rotate ${name}`}
            onClick={onTurn}
          >
            <ArrowClockwiseIcon size={16} />
          </ActionIcon>
        </Tooltip>
      </div>
    </div>
  );
};

export const turnClockwise = (turn: QuarterTurn): QuarterTurn => NEXT_TURN[turn];

const NEXT_TURN = { 0: 90, 90: 180, 180: 270, 270: 0 } as const;
