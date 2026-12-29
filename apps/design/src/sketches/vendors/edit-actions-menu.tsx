import type { EntityPageAction } from "@graffiti/shell/layouts/EntityPageActions.tsx";
import { SidePanel } from "@graffiti/ui/SidePanel";
import { VendorHistory } from "@graffiti/ui/vendors/VendorHistory";
import {
  ArrowsMergeIcon,
  CopySimpleIcon,
  FilePlusIcon,
  FolderPlusIcon,
  GavelIcon,
  LinkSimpleIcon,
  ListChecksIcon,
  UserPlusIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import type { SketchInfo } from "../sketch";
import { ContactFieldsList } from "./parts/contact-fields-list";
import { EditForm } from "./parts/edit-panel";
import { findVendor, LIFTS_ID, VENDOR_HREF } from "./parts/estate-vendors";
import { SketchedVendor } from "./parts/sketched-vendor";

export const sketch: SketchInfo = {
  title: "All on the page",
  summary:
    "Edit has only the fields. Everything that can be done to a vendor is in the ⋯ beside it on its page. Click the ⋯, then Edit, to see both. New issue, Invite to a tender, Add a file, Copy link and Copy UEN are ideas the app doesn’t have here yet.",
  tradeOff:
    "The menu has eight lines with no room to explain them, Delete… comes and goes as it does now, and merging is no longer where people look for it now.",
  status: "proposed",
  alternativesFor: "Edit panel: actions",
  order: 42,
};

export const Sketch = () => {
  const [isEditing, setIsEditing] = useState(false);
  const close = () => setIsEditing(false);

  return (
    <>
      <SketchedVendor vendor={VENDOR} moreActions={MORE} onEdit={() => setIsEditing(true)}>
        <VendorHistory history={VENDOR.history} />
      </SketchedVendor>
      {isEditing && (
        <SidePanel title={`Edit ${VENDOR.name}`} isModal onClose={close}>
          <EditForm contacts={<ContactFieldsList />} onClose={close} />
        </SidePanel>
      )}
    </>
  );
};

const VENDOR = findVendor(LIFTS_ID);

const ask = (label: string, icon: EntityPageAction["icon"]): EntityPageAction => ({
  label,
  icon,
  group: "other",
  asks: true,
  onSelect: () => undefined,
});

const MORE: ReadonlyArray<EntityPageAction> = [
  ask("Invite people", UserPlusIcon),
  ask("Add to project", FolderPlusIcon),
  ask("New issue", ListChecksIcon),
  ask("Invite to a tender", GavelIcon),
  ask("Add a file", FilePlusIcon),
  ask("Merge with another", ArrowsMergeIcon),
  { label: "Copy link", icon: LinkSimpleIcon, group: "copy", copy: VENDOR_HREF },
  { label: "Copy UEN", icon: CopySimpleIcon, group: "copy", copy: VENDOR.uen ?? "" },
];
