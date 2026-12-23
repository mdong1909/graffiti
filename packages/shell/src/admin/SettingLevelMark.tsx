import type { SettingSource } from "@graffiti/shared/admin/scopes.ts";
import { Mark } from "@graffiti/ui/Mark";
import { NamedIcon } from "@graffiti/ui/NamedIcon";
import type { ReactElement } from "react";

/** A level's mark: its scope's icon and color, Buildings for Everyone, Code for the default. */
export function SettingLevelMark({
  source,
  size = "sm",
}: {
  source: Pick<SettingSource, "icon" | "color">;
  size?: "xs" | "sm" | "md" | undefined;
}): ReactElement {
  return (
    <Mark color={source.color} size={size}>
      <NamedIcon name={source.icon} />
    </Mark>
  );
}
