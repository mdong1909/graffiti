import classes from "./Presence.module.css";

/**
 * Where what's new since you last looked begins, in a conversation or a list of events: a line
 * reading New and how many are new, placed above the first thing newer than your seen mark.
 * Place it between messages, never inside one's body, so the line runs across the avatar column
 * too. Nothing when nothing is new.
 */
export function UnreadDivider({ count }: { count: number }) {
  if (count <= 0) {
    return null;
  }
  return (
    <div className={classes.unread} role="separator" aria-label={`${count} new`}>
      <span className={classes.unreadLabel}>
        New<span className={classes.unreadCount}>{count}</span>
      </span>
    </div>
  );
}
