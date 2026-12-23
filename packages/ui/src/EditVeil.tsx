import classes from "./EditSurface.module.css";

/**
 * Sets a page back while part of it is being edited: the page shows through, washed out in light
 * and darkened in dark, and its links and controls wait until editing ends. What can be changed
 * sits in front on `EditSurface`s.
 *
 * It covers its nearest positioned ancestor, which must also isolate (`position: relative;
 * isolation: isolate`) so the veil and the surfaces share one stacking order, and its color
 * reaches on to the edges of whatever scrolls or clips it, the app's scroller on a page. Render it
 * only while editing.
 */
export function EditVeil() {
  return <div className={classes.veil} aria-hidden />;
}
