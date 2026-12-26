import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { findSameVendors } from "@graffiti/shared/vendors/vendor.ts";
import type { Vendor, VendorContact } from "@graffiti/shared/vendors/vendor.ts";
import { EntityPage } from "@graffiti/shell/layouts/EntityPage.tsx";
import type { EntityPageAction } from "@graffiti/shell/layouts/EntityPageActions.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { AppLink } from "@graffiti/ui/AppLink";
import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Anchor, Button, Group, Stack } from "@mantine/core";
import {
  AddressBookIcon,
  ArchiveIcon,
  ArrowsMergeIcon,
  ClockCounterClockwiseIcon,
  PencilSimpleIcon,
  TrashIcon,
} from "@phosphor-icons/react";

import { formatVendorPath } from "./paths";
import type { VendorActions } from "./use-vendor-actions";
import { VendorHistory, VendorHistoryRow } from "./vendor-history";

type VendorPageProps = {
  vendor: Vendor;
  /** Every one, to say which may be the same company. */
  vendors: ReadonlyArray<Vendor>;
  /** Left out for someone who can't change it. */
  actions: VendorActions | undefined;
  onEdit: () => void;
  /** Left out for someone who can't merge vendors. */
  onMerge: ((withId: string | null) => void) | undefined;
};

/** One vendor: how to reach it, what it's doing now, and everything it was part of. */
export const VendorPage = ({ vendor, vendors, actions, onEdit, onMerge }: VendorPageProps) => {
  const { id, name, uen, aliases, archivedOn, categories, contacts, history } = vendor;
  const same = findSameVendors(vendor, vendors);
  const contracts = history.filter(({ kind }) => kind === "contract");
  const openIssues = history.filter(({ kind, isOpen }) => kind === "issue" && isOpen);

  const change = usePendingAction(
    async (run: (actions: VendorActions) => Promise<string | undefined>) =>
      actions && (await run(actions)),
  );

  return (
    <EntityPage
      mark={<AccountAvatar name={name} size={56} />}
      title={name}
      badge={archivedOn !== null && <Badge>Archived</Badge>}
      facts={[
        [
          { label: "UEN", value: uen ?? <NoValue>Not known</NoValue> },
          {
            label: "Categories",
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
      ]}
      actions={
        actions &&
        getActions({
          vendor,
          isChanging: change.pending,
          onEdit,
          onMerge: onMerge && vendors.length > 1 ? () => onMerge(null) : undefined,
          onArchive: (isArchived) =>
            change.run(async ({ setArchived }) => await setArchived({ id, isArchived })),
          onDelete: async () => await actions.remove(id),
        })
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

      <Section title="Contacts">
        {contacts.length > 0 ? (
          <RowList bordered>
            {contacts.map((contact) => (
              <ContactRow key={contact.id} contact={contact} />
            ))}
          </RowList>
        ) : (
          <EmptyNote icon={AddressBookIcon} bordered>
            No contacts yet
          </EmptyNote>
        )}
      </Section>

      {contracts.length > 0 && (
        <Section title="Contracts">
          <RowList bordered>
            {contracts.map((entry) => (
              <VendorHistoryRow key={entry.id} entry={entry} />
            ))}
          </RowList>
        </Section>
      )}

      {openIssues.length > 0 && (
        <Section title="Open issues">
          <RowList bordered>
            {openIssues.map((entry) => (
              <VendorHistoryRow key={entry.id} entry={entry} />
            ))}
          </RowList>
        </Section>
      )}

      <VendorHistory history={history} />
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

const ContactRow = ({ contact: { name, role, email, phone } }: { contact: VendorContact }) => {
  const title = name || email || phone;

  return (
    <ListRow
      mark={<AccountAvatar name={title} size={28} />}
      title={title}
      summary={role || undefined}
      end={
        <Stack gap={0} align="flex-end">
          {email !== "" && (
            <Anchor href={`mailto:${email}`} size="sm">
              {email}
            </Anchor>
          )}
          {phone !== "" && (
            <Anchor href={`tel:${phone.replaceAll(/[^\d+]/g, "")}`} size="sm">
              {phone}
            </Anchor>
          )}
        </Stack>
      }
    />
  );
};

type ActionsOptions = {
  vendor: Vendor;
  isChanging: boolean;
  onEdit: () => void;
  onMerge: (() => void) | undefined;
  onArchive: (isArchived: boolean) => void;
  onDelete: () => Promise<string | undefined>;
};

const getActions = ({
  vendor: { name, archivedOn, canDelete },
  isChanging,
  onEdit,
  onMerge,
  onArchive,
  onDelete,
}: ActionsOptions): Array<EntityPageAction | false> => [
  {
    label: "Edit",
    icon: PencilSimpleIcon,
    group: "primary",
    onSelect: onEdit,
  },
  archivedOn === null
    ? {
        label: "Archive",
        icon: ArchiveIcon,
        group: "other",
        pending: isChanging,
        loadingLabel: "Saving…",
        onSelect: () => onArchive(true),
      }
    : {
        label: "Put back in the list",
        icon: ClockCounterClockwiseIcon,
        group: "other",
        pending: isChanging,
        loadingLabel: "Saving…",
        onSelect: () => onArchive(false),
      },
  onMerge !== undefined && {
    label: "Merge with another…",
    icon: ArrowsMergeIcon,
    group: "other",
    onSelect: onMerge,
  },
  canDelete && {
    label: "Delete…",
    icon: TrashIcon,
    group: "destructive",
    confirm: {
      title: `Delete ${name}?`,
      body: "Nothing links to it. Its contacts go with it, and it can’t be undone.",
      action: "Delete",
      loadingLabel: "Deleting…",
      onConfirm: onDelete,
    },
  },
];
