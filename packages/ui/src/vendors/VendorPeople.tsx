import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import type {
  VendorAccess,
  VendorContact,
  VendorProject,
} from "@graffiti/shared/vendors/vendor.ts";
import { Button, Group } from "@mantine/core";
import {
  EnvelopeSimpleIcon,
  EyeSlashIcon,
  ProhibitIcon,
  UserPlusIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { AccountAvatar } from "../AccountAvatar.tsx";
import type { ActionConfirmation } from "../actions.ts";
import { ConfirmModal } from "../ConfirmModal.tsx";
import { ControlNote } from "../ControlNote.tsx";
import { EmptyNote } from "../EmptyNote.tsx";
import { ListRow } from "../ListRow.tsx";
import { Notice } from "../Notice.tsx";
import { RowList } from "../RowList.tsx";
import { Section } from "../Section.tsx";
import { RowActions } from "../tables/RowActions.tsx";
import { ShareAgainDialog } from "./ShareAgainDialog.tsx";
import { VendorInviteDialog } from "./VendorInviteDialog.tsx";

type VendorPeopleProps = {
  vendorName: string;
  /** Offered when inviting. */
  contacts: ReadonlyArray<VendorContact>;
  access: VendorAccess;
  /** An archived vendor's people can't be invited. */
  canInvite: boolean;
  /** The ones its people see already. */
  projects: ReadonlyArray<VendorProject>;
  /** The open ones it isn't on, offered when inviting. */
  projectChoices: ReadonlyArray<VendorProject>;
  /** Each resolves to why it didn't work, or nothing when it did. */
  onInvite: (
    emails: ReadonlyArray<string>,
    projectIds: ReadonlyArray<string>,
  ) => Promise<PendingActionOutcome>;
  onResend: (inviteId: string) => Promise<PendingActionOutcome>;
  onWithdraw: (inviteId: string) => Promise<PendingActionOutcome>;
  onEndPerson: (memberId: string) => Promise<PendingActionOutcome>;
  onEndAll: () => Promise<PendingActionOutcome>;
  onShareAgain: (issueIds: ReadonlyArray<string>) => Promise<PendingActionOutcome>;
};

/** Who can use the app for a vendor and who is invited to, for an admin to add to or end. */
export const VendorPeople = ({
  vendorName,
  contacts,
  access: { people, invites, pastIssues },
  canInvite,
  projects,
  projectChoices,
  onInvite,
  onResend,
  onWithdraw,
  onEndPerson,
  onEndAll,
  onShareAgain,
}: VendorPeopleProps) => {
  const [open, setOpen] = useState<"invite" | "share" | null>(null);
  const resending = usePendingAction(onResend);
  const hasAccess = people.length + invites.length > 0;
  const close = () => setOpen(null);
  const [confirming, setConfirming] = useState<ActionConfirmation | null>(null);

  const confirmEndAll = () =>
    setConfirming({
      title: `End access for ${vendorName}?`,
      body: `Everyone from ${vendorName} is signed out at once, invites stop working, and they come off every project and stop seeing every issue. What they wrote and uploaded stays.`,
      action: "End access",
      loadingLabel: "Ending…",
      onConfirm: onEndAll,
    });

  return (
    <Section
      title="People with access"
      description="They see only the issues in their projects or shared with them, and the files they upload."
      action={
        <Group gap="xs">
          {hasAccess && (
            <Button size="compact-sm" variant="subtle" color="red" onClick={confirmEndAll}>
              End access…
            </Button>
          )}
          {canInvite && (
            <Button
              size="compact-sm"
              variant="default"
              leftSection={<UserPlusIcon size={14} />}
              onClick={() => setOpen("invite")}
            >
              Invite…
            </Button>
          )}
        </Group>
      }
    >
      {hasAccess ? (
        <RowList bordered>
          {people.map(({ id, name, email }) => (
            <ListRow
              key={id}
              mark={<AccountAvatar name={name || email} size={28} />}
              title={name || email}
              summary={name === "" ? undefined : email}
              end={
                <RowActions
                  name={name || email}
                  actions={[]}
                  menu={[
                    {
                      label: "End access…",
                      icon: ProhibitIcon,
                      isDestructive: true,
                      onSelect: () =>
                        setConfirming({
                          title: `End access for ${name || email}?`,
                          body:
                            people.length + invites.length === 1
                              ? `They are signed out at once. Nobody else from ${vendorName} has access, so it comes off every project and no issue is shared with it any more.`
                              : "They are signed out at once. What they wrote and uploaded stays.",
                          action: "End access",
                          loadingLabel: "Ending…",
                          onConfirm: async () => await onEndPerson(id),
                        }),
                    },
                  ]}
                />
              }
            />
          ))}
          {invites.map(({ id, email, isExpired }) => (
            <ListRow
              key={id}
              mark={<AccountAvatar name={email} size={28} />}
              title={email}
              summary={isExpired ? "Invite expired" : "Invited"}
              end={
                <RowActions
                  name={email}
                  actions={[]}
                  menu={[
                    {
                      label: "Send again",
                      icon: EnvelopeSimpleIcon,
                      onSelect: () => resending.run(id),
                    },
                    {
                      label: "Withdraw invite…",
                      icon: ProhibitIcon,
                      isDestructive: true,
                      onSelect: () =>
                        setConfirming({
                          title: `Withdraw the invite to ${email}?`,
                          body: "The link they were sent stops working.",
                          action: "Withdraw",
                          loadingLabel: "Withdrawing…",
                          onConfirm: async () => await onWithdraw(id),
                        }),
                    },
                  ]}
                />
              }
            />
          ))}
        </RowList>
      ) : (
        <EmptyNote icon={UsersIcon} bordered>
          Nobody from {vendorName} has access
        </EmptyNote>
      )}
      {resending.error && <ControlNote>{resending.error}</ControlNote>}
      {hasAccess && pastIssues.length > 0 && (
        <Notice
          tone="info"
          icon={EyeSlashIcon}
          action={
            <Button size="compact-sm" variant="default" onClick={() => setOpen("share")}>
              Share again…
            </Button>
          }
        >
          {pastIssues.length === 1
            ? "1 issue was shared with them before and is hidden now."
            : `${pastIssues.length} issues were shared with them before and are hidden now.`}
        </Notice>
      )}

      {open === "invite" && (
        <VendorInviteDialog
          vendorName={vendorName}
          contacts={contacts.filter(
            ({ email }) =>
              email !== "" &&
              ![...people, ...invites.filter(({ isExpired }) => !isExpired)].some(
                (known) => known.email.toLowerCase() === email.toLowerCase(),
              ),
          )}
          projects={projects}
          projectChoices={projectChoices}
          onInvite={onInvite}
          onClose={close}
        />
      )}
      {open === "share" && (
        <ShareAgainDialog
          vendorName={vendorName}
          issues={pastIssues}
          onShare={onShareAgain}
          onClose={close}
        />
      )}
      {confirming && (
        <ConfirmModal
          opened
          onClose={() => setConfirming(null)}
          icon={ProhibitIcon}
          title={confirming.title}
          action={confirming.action}
          loadingLabel={confirming.loadingLabel}
          onConfirm={confirming.onConfirm}
        >
          {confirming.body}
        </ConfirmModal>
      )}
    </Section>
  );
};
