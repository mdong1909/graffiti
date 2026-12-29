import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { nameColor } from "@graffiti/shared/people/profile-color.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { findSameVendors, hasVendorAccess } from "@graffiti/shared/vendors/vendor.ts";
import type { Vendor, VendorProject } from "@graffiti/shared/vendors/vendor.ts";
import { EntityPage } from "@graffiti/shell/layouts/EntityPage.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { AppLink } from "@graffiti/ui/AppLink";
import { Badge } from "@graffiti/ui/Badge";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { VendorContacts } from "@graffiti/ui/vendors/VendorContacts";
import { VendorHistory } from "@graffiti/ui/vendors/VendorHistory";
import { VendorPeople } from "@graffiti/ui/vendors/VendorPeople";
import { VendorPeopleFact } from "@graffiti/ui/vendors/VendorPeopleFact";
import { VendorProjects } from "@graffiti/ui/vendors/VendorProjects";
import { VendorProjectsFact } from "@graffiti/ui/vendors/VendorProjectsFact";
import { Anchor, Button, Group, Stack } from "@mantine/core";
import { ArchiveIcon, PencilSimpleIcon, ProhibitIcon } from "@phosphor-icons/react";

import { toHref } from "../../client/url/href";
import { formatProjectPath } from "../issues/paths";
import { MAX_PROJECT_NAME } from "../issues/schema";
import { formatVendorPath } from "./paths";
import type { VendorActions } from "./use-vendor-actions";

type VendorPageProps = {
  vendor: Vendor;
  /** Every one, to say which may be the same company. */
  vendors: ReadonlyArray<Vendor>;
  /** The estate's, with the vendors on each now. */
  projects: ReadonlyArray<VendorProject & { vendorIds: ReadonlyArray<string> }>;
  /** Someone who works for it has access or is invited, so it can go on a project. */
  hasContractors: boolean;
  canChangeProjects: boolean;
  /** Left out for someone who can't change it. */
  actions: VendorActions | undefined;
  onEdit: () => void;
  /** Left out for someone who can't merge vendors. */
  onMerge: ((withId: string | null) => void) | undefined;
};

/** One vendor: how to reach it, what it's doing now, and everything it was part of. */
export const VendorPage = ({
  vendor,
  vendors,
  projects,
  hasContractors,
  canChangeProjects,
  actions,
  onEdit,
  onMerge,
}: VendorPageProps) => {
  const { id, name, uen, logoImageId, aliases, archivedOn, categories, contacts, history, access } =
    vendor;
  const same = findSameVendors(vendor, vendors);
  const on = projects.filter(({ vendorIds }) => vendorIds.includes(id));
  const choices = projects.filter((project) => !project.isClosed && !on.includes(project));
  const showsProjects =
    actions !== undefined && canChangeProjects && (on.length > 0 || hasContractors);

  const change = usePendingAction(
    async (run: (actions: VendorActions) => Promise<string | undefined>) =>
      actions && (await run(actions)),
  );

  return (
    <EntityPage
      // The colour its initials have.
      color={nameColor(name)}
      mark={<AccountAvatar name={name} src={formatAvatarUrl(logoImageId)} size={56} />}
      title={name}
      badge={archivedOn !== null && <Badge>Archived</Badge>}
      facts={[
        [
          access !== null &&
            access.people.length > 0 && {
              label: "People",
              value: <VendorPeopleFact people={access.people} />,
            },
          on.length > 0 && { label: "Projects", value: <VendorProjectsFact projects={on} /> },
        ],
        [
          { label: "UEN", value: uen },
          {
            label: "Tags",
            value: categories.length > 0 && (
              <Group gap={6}>
                {categories.map((category) => (
                  <Badge key={category.id}>{category.name}</Badge>
                ))}
              </Group>
            ),
          },
          { label: "Also called", value: aliases.length > 0 && aliases.join(", ") },
        ],
        [
          {
            label: "Contacts",
            value: contacts.length > 0 && <VendorContacts contacts={contacts} />,
          },
        ],
      ]}
      actions={
        actions && [
          { label: "Edit", icon: PencilSimpleIcon, group: "primary", onSelect: onEdit },
          hasVendorAccess(vendor) && {
            label: "End everyone’s access",
            icon: ProhibitIcon,
            group: "destructive",
            confirm: {
              title: `End access for ${name}?`,
              body: `Everyone from ${name} is signed out at once, invites stop working, and they come off every project and stop seeing every issue. What they wrote and uploaded stays.`,
              action: "End access",
              loadingLabel: "Ending…",
              onConfirm: async () => await actions.endAccess(id),
            },
          },
        ]
      }
    >
      <VendorNotices
        vendor={vendor}
        same={same}
        onMerge={onMerge}
        onUseUen={
          actions &&
          ((bidUen) => change.run(async ({ update }) => await update({ id, uen: bidUen })))
        }
        isSaving={change.pending}
        error={change.error}
      />

      {actions && access && (
        <VendorPeople
          vendorName={name}
          contacts={contacts}
          access={access}
          canInvite={archivedOn === null}
          projects={hasContractors ? on : []}
          // Inviting the first person takes the vendor off whatever it was on, so those are offered again.
          projectChoices={hasContractors ? choices : projects.filter(({ isClosed }) => !isClosed)}
          onInvite={async (emails, projectIds) => await actions.invite(id, emails, projectIds)}
          onResend={actions.resendInvite}
          onWithdraw={actions.withdrawInvite}
          onEndPerson={actions.endPerson}
          onShareAgain={async (issueIds) => await actions.shareAgain(id, issueIds)}
        />
      )}

      {showsProjects && (
        <VendorProjects
          vendorName={name}
          projects={on.map((project) => ({
            ...project,
            href: toHref(formatProjectPath(project.id)),
          }))}
          choices={choices}
          canAdd={hasContractors}
          maxName={MAX_PROJECT_NAME}
          onAdd={async (projectId) => await actions.addToProject(id, projectId)}
          onCreate={async (projectName) => await actions.createProject(id, projectName)}
          onTakeOff={async (projectId) => await actions.takeOffProject(id, projectId)}
        />
      )}

      <VendorHistory
        history={
          showsProjects
            ? history.filter(
                (entry) =>
                  entry.kind !== "project" || !on.some((project) => project.id === entry.id),
              )
            : history
        }
      />
    </EntityPage>
  );
};

type VendorNoticesProps = {
  vendor: Vendor;
  same: ReadonlyArray<Vendor>;
  onMerge: VendorPageProps["onMerge"];
  onUseUen: ((uen: string) => void) | undefined;
  isSaving: boolean;
  error: string | null;
};

/** What someone should look at: another vendor that may be this one, or a UEN nobody has confirmed. */
const VendorNotices = ({
  vendor: { uen, bidUen, archivedOn },
  same,
  onMerge,
  onUseUen,
  isSaving,
  error,
}: VendorNoticesProps) => {
  // Another vendor with the same UEN is said to be the same company instead.
  const suggestedUen =
    uen === null && bidUen && !same.some((other) => other.uen === bidUen.uen) ? bidUen : null;

  if (!error && archivedOn === null && same.length === 0 && !suggestedUen) {
    return null;
  }

  return (
    <Stack gap="sm">
      {error && <Notice tone="danger">{error}</Notice>}
      {archivedOn !== null && (
        <Notice tone="neutral" icon={ArchiveIcon}>
          {`Archived on ${formatDay(archivedOn)}, so it isn’t offered when picking a vendor.`}
        </Notice>
      )}
      {same.map((other) => (
        <Notice
          key={other.id}
          tone="warning"
          action={
            onMerge && (
              <Button size="compact-sm" variant="default" onClick={() => onMerge(other.id)}>
                Merge
              </Button>
            )
          }
        >
          This may be the same company as{" "}
          <Anchor component={AppLink} href={formatVendorPath(other.id)} inherit>
            {other.name}
          </Anchor>
          .
        </Notice>
      ))}
      {suggestedUen && (
        <Notice
          tone="info"
          action={
            onUseUen && (
              <LoadingButton
                size="compact-sm"
                variant="default"
                loading={isSaving}
                loadingLabel="Saving…"
                onClick={() => onUseUen(suggestedUen.uen)}
              >
                Use it
              </LoadingButton>
            )
          }
        >
          {`Its last bid gave the UEN ${suggestedUen.uen}${suggestedUen.acraName === null ? "" : `, which ACRA has as ${suggestedUen.acraName}`}.`}
        </Notice>
      )}
    </Stack>
  );
};
