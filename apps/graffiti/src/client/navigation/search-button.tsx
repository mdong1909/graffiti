import { useIsMounted } from "@graffiti/client/hooks/use-is-mounted.ts";
import { Button } from "@mantine/core";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";

import classes from "./search-button.module.css";

/** Opens the command menu, drawn as the search box it opens. */
export const SearchButton = ({ onClick }: { onClick: () => void }) => {
  const isMounted = useIsMounted();

  // Read only once hydrated: the server cannot know the platform, so it renders "Ctrl".
  const modifierKey =
    isMounted && /Macintosh|Mac\s+OS\s+X/i.test(navigator.userAgent) ? "⌘" : "Ctrl";

  return (
    <Button variant="default" size="sm" className={classes.search} onClick={onClick}>
      <span className={classes.label}>
        <MagnifyingGlassIcon size={16} />
        Search
      </span>

      <kbd className={classes.shortcut}>{modifierKey}+K</kbd>
    </Button>
  );
};
