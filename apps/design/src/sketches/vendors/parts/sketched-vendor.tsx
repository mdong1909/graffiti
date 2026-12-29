import { nameColor } from "@graffiti/shared/people/profile-color.ts";
import { findSameVendors } from "@graffiti/shared/vendors/vendor.ts";
import type { Vendor, VendorProject } from "@graffiti/shared/vendors/vendor.ts";
import { EntityPage } from "@graffiti/shell/layouts/EntityPage.tsx";
import type { EntityPageAction } from "@graffiti/shell/layouts/EntityPageActions.tsx";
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
import { useState } from "react";
import type { ReactNode } from "react";

import { ESTATE_VENDORS, LIFTS_PROJECTS, OTHER_PROJECTS, VENDOR_HREF } from "./estate-vendors";
import { VENDOR_LOGOS } from "./vendor-logos";
import { VENDOR_PEOPLE_ACTIONS } from "./vendor-people-actions";

type SketchedVendorProps = {
  vendor: Vendor;
  /** For the ⋯ beside Edit, before the one that ends access. */
  moreActions?: ReadonlyArray<EntityPageAction>;
  onEdit?: () => void;
  children: ReactNode;
};

/**
 * A vendor's page around its sections, as the app's admin sees it. Its projects change until the page is reloaded; its
 * other actions do nothing here.
 */
export const SketchedVendor = ({
  vendor,
  moreActions = [],
  onEdit = () => undefined,
  children,
}: SketchedVendorProps) => {
  const { name, uen, aliases, categories, contacts, access } = vendor;
  const [projects, setProjects] = useState(LIFTS_PROJECTS);
  const known = [...LIFTS_PROJECTS, ...OTHER_PROJECTS];
  const choices = known.filter(
    (project) => !project.isClosed && !projects.some(({ id }) => id === project.id),
  );

  const add = async (project: VendorProject | undefined) => {
    if (project) {
      setProjects((current) => [...current, project]);
    }

    return await Promise.resolve(undefined);
  };

  return (
    <EntityPage
      color={nameColor(name)}
      washOnly
      mark={<AccountAvatar name={name} src={VENDOR_LOGOS[vendor.id]} size={56} />}
      title={name}
      facts={[
        [
          access && { label: "People", value: <VendorPeopleFact people={access.people} /> },
          projects.length > 0 && {
            label: "Projects",
            value: <VendorProjectsFact projects={projects} />,
          },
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
        { label: "Edit", icon: PencilSimpleIcon, group: "primary", onSelect: onEdit },
        ...moreActions,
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
          {...VENDOR_PEOPLE_ACTIONS}
        />
      )}
      <VendorProjects
        vendorName={name}
        projects={projects.map((project) => ({ ...project, href: "/tools/issues" }))}
        choices={choices}
        canAdd
        maxName={100}
        onAdd={async (projectId) => await add(known.find(({ id }) => id === projectId))}
        onCreate={async (projectName) =>
          await add({ id: projectName, name: projectName, isClosed: false, issueCount: 0 })
        }
        onTakeOff={async (projectId) => {
          setProjects((current) => current.filter(({ id }) => id !== projectId));

          return await Promise.resolve(undefined);
        }}
      />
      {children}
    </EntityPage>
  );
};
