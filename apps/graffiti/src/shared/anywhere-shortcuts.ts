import { defineShortcut, defineShortcutGroup } from "@graffiti/shared/shortcuts/define.ts";
import type { Icon } from "@phosphor-icons/react";
import { GlobeHemisphereWestIcon } from "@phosphor-icons/react";

/** The shortcuts that work on every page under the app's bar. */
export const ANYWHERE = defineShortcutGroup({
  id: "anywhere",
  label: "Anywhere",
  icon: GlobeHemisphereWestIcon,
  color: "blue",
  where: "anywhere",
});

type GoToShortcutOptions = {
  /** Never changes, whatever the place is called. */
  id: string;
  name: string;
  icon: Icon;
  /** Pressed after G. */
  key: string;
};

/** G and then a letter, which opens a place. */
export const defineGoToShortcut = ({ id, name, icon, key }: GoToShortcutOptions) =>
  defineShortcut({
    id: `go.${id}`,
    keys: `G ${key}`,
    does: `Go to ${name}`,
    icon,
    group: ANYWHERE,
  });
