import { StatusDot } from "@graffiti/ui/StatusDot";
import { Menu } from "@mantine/core";
import { SparkleIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { fbs } from "fbtee";
import type { ReactElement } from "react";

/**
 * The account menu's What's new, with a blue dot while something is new: blue, not the bell's red,
 * since nothing here waits on the viewer. `open` is the list's page, or what opens it in Help.
 */
export function WhatsNewMenuItem({
  hasNew,
  open,
}: {
  hasNew: boolean;
  open: string | (() => void);
}): ReactElement {
  const dot = hasNew ? (
    <StatusDot
      color="blue"
      size={8}
      label={fbs(
        "Something new",
        "Screen reader label for the dot on What's new in the account menu",
      )}
    />
  ) : null;
  const label = fbs("What’s new", "Account menu item that opens the newest changes to the app");
  return typeof open === "string" ? (
    <Menu.Item
      component={Link}
      href={open}
      leftSection={<SparkleIcon size={15} />}
      rightSection={dot}
    >
      {label}
    </Menu.Item>
  ) : (
    <Menu.Item leftSection={<SparkleIcon size={15} />} rightSection={dot} onClick={open}>
      {label}
    </Menu.Item>
  );
}
