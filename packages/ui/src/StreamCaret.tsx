import classes from "./StreamCaret.module.css";

/**
 * A blinking block at the end of text still arriving, as an agent streams its answer. Put it
 * right after the last word, inside the paragraph; it stops blinking under reduced motion.
 */
export function StreamCaret() {
  return <span className={classes.caret} aria-hidden />;
}
