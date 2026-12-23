import type { CSSProperties } from "react";

import classes from "./Presence.module.css";

const HOP_DELAYS = [0, 140, 280];

/**
 * Three balls hopping in turn, the mark for someone writing: inside `TypingIndicator`'s bubble
 * and beside a writer in the people list. Still under reduced motion.
 */
export function TypingHops({
  size = 6,
}: {
  /** Each ball's width, in pixels; it hops a little more than its own height. */
  size?: number;
}) {
  const style: CSSProperties & Record<"--graffiti-hop-size", string> = {
    "--graffiti-hop-size": `${size}px`,
  };
  return (
    <span className={classes.hops} style={style} aria-hidden>
      {HOP_DELAYS.map((delay) => {
        const hop: CSSProperties & Record<"--hop-delay", string> = { "--hop-delay": `${delay}ms` };
        return (
          <span key={delay} className={classes.hop} style={hop}>
            <span className={classes.hopShadow} />
            <span className={classes.hopBall} />
          </span>
        );
      })}
    </span>
  );
}
