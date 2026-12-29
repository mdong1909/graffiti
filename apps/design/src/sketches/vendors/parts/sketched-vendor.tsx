import { nameColor } from "@graffiti/shared/people/profile-color.ts";
import { findSameVendors } from "@graffiti/shared/vendors/vendor.ts";
import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { EntityPage } from "@graffiti/shell/layouts/EntityPage.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { AppLink } from "@graffiti/ui/AppLink";
import { Badge } from "@graffiti/ui/Badge";
import { Notice } from "@graffiti/ui/Notice";
import { VendorContacts } from "@graffiti/ui/vendors/VendorContacts";
import { VendorPeople } from "@graffiti/ui/vendors/VendorPeople";
import { VendorPeopleFact } from "@graffiti/ui/vendors/VendorPeopleFact";
import { VendorProjects } from "@graffiti/ui/vendors/VendorProjects";
import { VendorProjectsFact } from "@graffiti/ui/vendors/VendorProjectsFact";
import { Anchor, Button, Group } from "@mantine/core";
import { PencilSimpleIcon, ProhibitIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { ESTATE_VENDORS, LIFTS_PROJECTS, OTHER_PROJECTS, VENDOR_HREF } from "./estate-vendors";
import { VENDOR_LOGOS } from "./vendor-logos";
import { VENDOR_PEOPLE_ACTIONS, VENDOR_PROJECT_ACTIONS } from "./vendor-people-actions";

type SketchedVendorProps = {
  vendor: Vendor;
  children: ReactNode;
};

/** A vendor's page around its sections, as the app's admin sees it. Its actions do nothing here. */
export const SketchedVendor = ({ vendor, children }: SketchedVendorProps) => {
  const { name, uen, aliases, categories, contacts, access } = vendor;

  return (
    <EntityPage
      color={nameColor(name)}
      mark={<AccountAvatar name={name} src={VENDOR_LOGOS[vendor.id]} size={56} />}
      title={name}
      facts={[
        [
          access && { label: "People", value: <VendorPeopleFact people={access.people} /> },
          { label: "Projects", value: <VendorProjectsFact projects={LIFTS_PROJECTS} /> },
        ],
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
      actions={[
        { label: "Edit", icon: PencilSimpleIcon, group: "primary", onSelect: () => {} },
        {
          label: "End everyone’s access",
          icon: ProhibitIcon,
          group: "destructive",
          confirm: {
            title: `End access for ${name}?`,
            body: `Everyone from ${name} is signed out at once, invites stop working, and they come off every project and stop seeing every issue. What they wrote and uploaded stays.`,
            action: "End access",
            loadingLabel: "Ending…",
            onConfirm: async () => await Promise.resolve(undefined),
          },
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
      {access && (
        <VendorPeople
          vendorName={name}
          contacts={contacts}
          access={access}
          canInvite
          projects={LIFTS_PROJECTS}
          projectChoices={OTHER_PROJECTS}
          {...VENDOR_PEOPLE_ACTIONS}
        />
      )}
      <VendorProjects
        vendorName={name}
        projects={LIFTS_PROJECTS.map((project) => ({ ...project, href: "/tools/issues" }))}
        choices={OTHER_PROJECTS}
        canAdd
        maxName={100}
        {...VENDOR_PROJECT_ACTIONS}
      />
      {children}
    </EntityPage>
  );
};
