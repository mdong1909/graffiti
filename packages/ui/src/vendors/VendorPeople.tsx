import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import type {
  VendorAccess,
  VendorContact,
  VendorProject,
} from "@graffiti/shared/vendors/vendor.ts";
import { Button, SimpleGrid } from "@mantine/core";
import {
  EnvelopeSimpleIcon,
  EyeSlashIcon,
  ProhibitIcon,
  UserPlusIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { ControlNote } from "../ControlNote.tsx";
import { EmptyNote } from "../EmptyNote.tsx";
import { Notice } from "../Notice.tsx";
import { Section } from "../Section.tsx";
import { VENDOR_PEOPLE_ANCHOR } from "./anchors.ts";
import { ShareAgainDialog } from "./ShareAgainDialog.tsx";
import { VendorInviteDialog } from "./VendorInviteDialog.tsx";
import { VendorPerson } from "./VendorPerson.tsx";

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
  onShareAgain: (issueIds: ReadonlyArray<string>) => Promise<PendingActionOutcome>;
};

/** Who can use the app for a vendor and who is invited to, as a team’s members are, for an admin to add to or end. */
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
  onShareAgain,
}: VendorPeopleProps) => {
  const [open, setOpen] = useState<"invite" | "share" | null>(null);
  const resending = usePendingAction(onResend);
  const hasAccess = people.length + invites.length > 0;
  const close = () => setOpen(null);

  const findContact = (email: string) =>
    contacts.find((contact) => contact.email.toLowerCase() === email.toLowerCase());

  return (
    <Section
      id={VENDOR_PEOPLE_ANCHOR}
      title="People"
      action={
        canInvite && (
          <Button
            size="compact-sm"
            variant="subtle"
            color="gray"
            leftSection={<UserPlusIcon size={14} />}
            onClick={() => setOpen("invite")}
          >
            Invite…
          </Button>
        )
      }
    >
      {hasAccess ? (
        <SimpleGrid cols={{ base: 1, xs: 2, lg: 3 }} spacing="md" verticalSpacing="md">
          {people.map(({ id, name, email }) => (
            <VendorPerson
              key={id}
              name={name || email}
              lines={[findContact(email)?.role ?? "", name === "" ? "" : email].filter(Boolean)}
              actions={[
                {
                  label: "End access",
                  icon: ProhibitIcon,
                  group: "destructive",
                  confirm: {
                    title: `End access for ${name || email}?`,
                    body:
                      people.length + invites.length === 1
                        ? `They are signed out at once. Nobody else from ${vendorName} has access, so it comes off every project and no issue is shared with it any more.`
                        : "They are signed out at once. What they wrote and uploaded stays.",
                    action: "End access",
                    loadingLabel: "Ending…",
                    onConfirm: async () => await onEndPerson(id),
                  },
                },
              ]}
            />
          ))}
          {invites.map(({ id, email, isExpired }) => {
            const name = findContact(email)?.name ?? "";

            return (
              <VendorPerson
                key={id}
                name={name || email}
                lines={[isExpired ? "Invite expired" : "Invited", name === "" ? "" : email].filter(
                  Boolean,
                )}
                actions={[
                  {
                    label: "Send again",
                    icon: EnvelopeSimpleIcon,
                    group: "other",
                    onSelect: () => resending.run(id),
                  },
                  {
                    label: "Withdraw invite",
                    icon: ProhibitIcon,
                    group: "destructive",
                    confirm: {
                      title: `Withdraw the invite to ${email}?`,
                      body: "The link they were sent stops working.",
                      action: "Withdraw",
                      loadingLabel: "Withdrawing…",
                      onConfirm: async () => await onWithdraw(id),
                    },
                  },
                ]}
              />
            );
          })}
        </SimpleGrid>
      ) : (
        <EmptyNote icon={UsersIcon}>Nobody from {vendorName} has access</EmptyNote>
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
    </Section>
  );
};
