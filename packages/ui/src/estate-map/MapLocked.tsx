import { Anchor } from "@mantine/core";
import { LockSimpleIcon } from "@phosphor-icons/react";

import { AppLink } from "../AppLink.tsx";
import { EmptyNote } from "../EmptyNote.tsx";

type MapLockedProps = {
  /** Where the map is added, for someone who may. */
  settingsHref?: string | undefined;
};

/** What the Map tool says until the estate's map is added. */
export const MapLocked = ({ settingsHref }: MapLockedProps) => (
  <EmptyNote
    icon={LockSimpleIcon}
    bordered
    action={
      settingsHref && (
        <Anchor component={AppLink} href={settingsHref} size="sm">
          Add the map
        </Anchor>
      )
    }
  >
    {settingsHref
      ? "Map is locked until the estate’s map is added in the estate settings."
      : "Map is locked until an admin adds the estate’s map."}
  </EmptyNote>
);
