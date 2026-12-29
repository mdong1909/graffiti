import { findSameVendors } from "@graffiti/shared/vendors/vendor.ts";
import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { EntityPage } from "@graffiti/shell/layouts/EntityPage.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { AppLink } from "@graffiti/ui/AppLink";
import { Badge } from "@graffiti/ui/Badge";
import { Notice } from "@graffiti/ui/Notice";
import { VendorContacts } from "@graffiti/ui/vendors/VendorContacts";
import { VendorPeople } from "@graffiti/ui/vendors/VendorPeople";
import { Anchor, Button, Group } from "@mantine/core";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { ESTATE_VENDORS, VENDOR_HREF } from "./estate-vendors";
import { VENDOR_LOGOS } from "./vendor-logos";
import { VENDOR_PEOPLE_ACTIONS } from "./vendor-people-actions";

type SketchedVendorProps = {
  vendor: Vendor;
  children: ReactNode;
};

/** A vendor's page around its sections, as the app's admin sees it. Its actions do nothing here. */
export const SketchedVendor = ({ vendor, children }: SketchedVendorProps) => {
  const { name, uen, aliases, categories, contacts, access } = vendor;

  return (
    <EntityPage
      mark={<AccountAvatar name={name} src={VENDOR_LOGOS[vendor.id]} size={56} />}
      title={name}
      facts={[
        [
          { label: "UEN", value: uen },
          {
            label: "Tags",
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
        [{ label: "Contacts", value: <VendorContacts contacts={contacts} /> }],
      ]}
      actions={[{ label: "Edit", icon: PencilSimpleIcon, group: "primary", onSelect: () => {} }]}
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
      {access && (
        <VendorPeople
          vendorName={name}
          contacts={contacts}
          access={access}
          canInvite
          {...VENDOR_PEOPLE_ACTIONS}
        />
      )}
      {children}
    </EntityPage>
  );
};
