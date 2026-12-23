import { ArrowUpIcon, PlugIcon } from "@phosphor-icons/react";

import classes from "./ConnectPanel.module.css";

/**
 * A later prompt on a page whose first prompt draws the panel: what it needs, and a link that
 * scrolls up to the panel and makes it flash.
 */
export function ConnectAboveLine({ names, onShow }: { names: string; onShow: () => void }) {
  return (
    <p className={classes.line}>
      <PlugIcon size={14} className={classes.lineIcon} />
      <span>Needs {names}.</span>
      <button type="button" className={classes.lineLink} onClick={onShow}>
        Connect above
        <ArrowUpIcon size={12} />
      </button>
    </p>
  );
}
