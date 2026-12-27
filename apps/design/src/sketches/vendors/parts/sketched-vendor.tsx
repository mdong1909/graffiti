import { findSameVendors } from "@graffiti/shared/vendors/vendor.ts";
import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { EntityPage } from "@graffiti/shell/layouts/EntityPage.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { AppLink } from "@graffiti/ui/AppLink";
import { Badge } from "@graffiti/ui/Badge";
import type { FactGroup } from "@graffiti/ui/FactGrid";
import { Notice } from "@graffiti/ui/Notice";
import { Anchor, Button, Group } from "@mantine/core";
import { ArchiveIcon, ArrowsMergeIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { ESTATE_VENDORS, VENDOR_HREF } from "./estate-vendors";

type SketchedVendorProps = {
  vendor: Vendor;
  /** Under what the app's side column says. */
  moreFacts?: ReadonlyArray<FactGroup>;
  logo?: string;
  /** Leaves out Archive and the ⋯ menu. */
  hasOnlyEdit?: boolean;
  children: ReactNode;
};

/** A vendor's page around its sections, as the app's admin sees it. Its actions do nothing here. */
export const SketchedVendor = ({
  vendor,
  moreFacts = [],
  logo,
  hasOnlyEdit = false,
  children,
}: SketchedVendorProps) => {
  const { name, uen, aliases, categories } = vendor;

  return (
    <EntityPage
      mark={<AccountAvatar name={name} src={logo} size={56} />}
      title={name}
      facts={[
        [
          { label: "UEN", value: uen },
          {
            label: "Categories",
            value: (
              <Group gap={6}>
                {categories.map((category) => (
                  <Badge key={category.id}>{category.name}</Badge>
                ))}
              </Group>
            ),
          },
          { label: "Also called", value: aliases.length > 0 && aliases.join(", ") },
        ],
        ...moreFacts,
      ]}
      actions={[
        { label: "Edit", icon: PencilSimpleIcon, group: "primary", onSelect: () => {} },
        !hasOnlyEdit && { label: "Archive", icon: ArchiveIcon, group: "other", onSelect: () => {} },
        !hasOnlyEdit && {
          label: "Merge with another…",
          icon: ArrowsMergeIcon,
          group: "other",
          onSelect: () => {},
        },
      ]}
    >
      {findSameVendors(vendor, ESTATE_VENDORS).map((other) => (
        <Notice
          key={other.id}
          tone="warning"
          action={
            <Button size="compact-sm" variant="default">
              Merge
            </Button>
          }
        >
          This may be the same company as{" "}
          <Anchor component={AppLink} href={VENDOR_HREF} inherit>
            {other.name}
          </Anchor>
          .
        </Notice>
      ))}
      {children}
    </EntityPage>
  );
};
