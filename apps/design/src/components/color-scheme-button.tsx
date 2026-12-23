import { ActionIcon, Tooltip, useMantineColorScheme } from "@mantine/core";
import { MoonIcon, SunIcon } from "@phosphor-icons/react";

import classes from "./color-scheme-button.module.css";

/** Both icons are drawn and CSS picks one, since the server can't know the scheme. */
export const ColorSchemeButton = () => {
  const { toggleColorScheme } = useMantineColorScheme();

  return (
    <Tooltip label="Switch light or dark">
      <ActionIcon
        variant="subtle"
        color="gray"
        onClick={toggleColorScheme}
        aria-label="Switch light or dark"
      >
        <MoonIcon size={18} className={classes.moon} />
        <SunIcon size={18} className={classes.sun} />
      </ActionIcon>
    </Tooltip>
  );
};
