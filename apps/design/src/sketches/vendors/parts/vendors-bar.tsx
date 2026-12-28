import { VENDOR_ORDERS } from "@graffiti/shared/vendors/vendor.ts";
import type { VendorOrder } from "@graffiti/shared/vendors/vendor.ts";
import { PageActionButton } from "@graffiti/ui/PageActionButton";
import { defineShortcut, defineShortcutGroup } from "@graffiti/ui/shortcuts";
import { SortMenu } from "@graffiti/ui/SortMenu";
import { Group, VisuallyHidden } from "@mantine/core";
import { PlusIcon, StorefrontIcon } from "@phosphor-icons/react";

type VendorsBarProps = {
  order: VendorOrder;
  onOrderChange: (order: VendorOrder) => void;
};

/** The buttons over the list. There is no search here: the header's finds vendors. */
export const VendorsBar = ({ order, onOrderChange }: VendorsBarProps) => (
  <Group gap="xs" justify="space-between">
    <VisuallyHidden component="h1">Vendors</VisuallyHidden>
    <SortMenu value={order} options={VENDOR_ORDERS} onChange={onOrderChange} align="start" />
    <PageActionButton
      shortcut={ADD_VENDOR}
      icon={PlusIcon}
      label="Add"
      name="Add vendor"
      onClick={() => undefined}
    />
  </Group>
);

const ADD_VENDOR = defineShortcut({
  id: "vendors.add",
  keys: "C",
  does: "Add vendor",
  icon: PlusIcon,
  group: defineShortcutGroup({
    id: "vendors",
    label: "In Vendors",
    icon: StorefrontIcon,
    color: "grape",
    where: "place",
  }),
});
