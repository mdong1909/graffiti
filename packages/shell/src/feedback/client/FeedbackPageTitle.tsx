import { pageTitleParts } from "@graffiti/shared/pageTitle.js";

import classes from "./FeedbackPageTitle.module.css";

/**
 * A page's title as feedback keeps it, the tab's title with the app's name left off, drawn with
 * its parts apart (`~tomas`, then `Tomás Silva`, dimmed) rather than joined by the tab's middle dot.
 */
export function FeedbackPageTitle({ title }: { title: string }) {
  return (
    <span>
      {pageTitleParts(title).map((part, index) => (
        <span key={index} className={classes.part}>
          {part}
        </span>
      ))}
    </span>
  );
}
