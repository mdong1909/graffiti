import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { findInvitableContacts, hasVendorAccess } from "@graffiti/shared/vendors/vendor.ts";
import type { Vendor, VendorProject } from "@graffiti/shared/vendors/vendor.ts";
import { Button } from "@mantine/core";
import { ProhibitIcon, TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { ActionConfirm } from "../ActionConfirm.tsx";
import type { Action } from "../actions.ts";
import { ControlNote } from "../ControlNote.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { Section } from "../Section.tsx";
import { SettingsRow } from "../SettingsRow.tsx";
import { confirmEndVendorAccess } from "./end-vendor-access.ts";
import { VendorInviteDialog } from "./VendorInviteDialog.tsx";
import { VendorProjectDialog } from "./VendorProjectDialog.tsx";

/** Each action resolves to why it didn't work, or nothing when it did. */
export type VendorActionRowsProps = {
  vendor: Pick<Vendor, "name" | "contacts" | "access" | "archivedOn" | "canDelete">;
  /** Something typed isn't saved, which a merge would lose. */
  hasChanges: boolean;
  onInvite: (emails: ReadonlyArray<string>) => Promise<PendingActionOutcome>;
  onEndAccess: () => Promise<PendingActionOutcome>;
  /** Left out for someone who can't change projects. */
  projects?:
    | {
        /** How many it's on. */
        onCount: number;
        /** The open ones it isn't on. */
        choices: ReadonlyArray<VendorProject>;
        /** False while nobody from the vendor has access. */
        canAdd: boolean;
        maxName: number;
        onAdd: (projectId: string) => Promise<PendingActionOutcome>;
        onCreate: (name: string) => Promise<PendingActionOutcome>;
      }
    | undefined;
  /** Left out for someone who can't merge vendors. */
  merge?: { hasOthers: boolean; onOpen: () => void } | undefined;
  onPutBack: () => Promise<PendingActionOutcome>;
  onDelete: () => Promise<PendingActionOutcome>;
};

/**
 * Everything that can be done to a vendor, a row each with what it does. One that can't be done yet stays and says why;
 * one the viewer may never do is left out.
 */
export const VendorActionRows = ({
  vendor,
  hasChanges,
  onInvite,
  onEndAccess,
  projects,
  merge,
  onPutBack,
  onDelete,
}: VendorActionRowsProps) => {
  const { name, contacts, access, archivedOn, canDelete } = vendor;
  const [open, setOpen] = useState<"invite" | "project" | null>(null);
  const [confirming, setConfirming] = useState<Action | null>(null);
  const putBack = usePendingAction(onPutBack);
  const isArchived = archivedOn !== null;
  const canEndAccess = hasVendorAccess(vendor);
  const close = () => setOpen(null);

  return (
    // Its dialogs are forms of their own. React passes their submit on to the form these rows are in, which would save it.
    <div onSubmit={(event) => event.stopPropagation()}>
      <Section card>
        {isArchived && (
          <SettingsRow
            label="Put back in the list"
            description="It’s archived, so it isn’t offered when picking a vendor."
            actions={
              <LoadingButton
                variant="default"
                size="xs"
                loading={putBack.pending}
                loadingLabel="Saving…"
                onClick={() => putBack.run()}
              >
                Put back
              </LoadingButton>
            }
            detail={putBack.error && <ControlNote>{putBack.error}</ControlNote>}
          />
        )}
        {access && (
          <SettingsRow
            label="Invite people"
            description={
              isArchived
                ? "Put it back in the list first."
                : "They get an email with a link to use the app."
            }
            actions={
              <Button
                variant="default"
                size="xs"
                disabled={isArchived}
                onClick={() => setOpen("invite")}
              >
                Invite…
              </Button>
            }
          />
        )}
        {projects && (
          <SettingsRow
            label="Add to a project"
            description={
              projects.canAdd
                ? "Its people see every issue in it."
                : "Someone from it has to be invited first."
            }
            actions={
              <Button
                variant="default"
                size="xs"
                disabled={!projects.canAdd}
                onClick={() => setOpen("project")}
              >
                Add…
              </Button>
            }
          />
        )}
        {merge && (
          <SettingsRow
            label="Merge with another vendor"
            description={describeMerge(merge.hasOthers, hasChanges)}
            actions={
              <Button
                variant="default"
                size="xs"
                disabled={!merge.hasOthers || hasChanges}
                onClick={merge.onOpen}
              >
                Merge…
              </Button>
            }
          />
        )}
        {access && (
          <SettingsRow
            tone="danger"
            label="End everyone’s access"
            description={
              canEndAccess
                ? describeEndAccess(
                    access.people.length,
                    access.invites.length,
                    projects?.onCount ?? 0,
                  )
                : "Nobody from it has access."
            }
            actions={
              <Button
                variant="light"
                color="red"
                size="xs"
                disabled={!canEndAccess}
                onClick={() =>
                  setConfirming({
                    label: "End everyone’s access",
                    icon: ProhibitIcon,
                    group: "destructive",
                    confirm: confirmEndVendorAccess(name, onEndAccess),
                  })
                }
              >
                End access…
              </Button>
            }
          />
        )}
        <SettingsRow
          tone="danger"
          label="Delete"
          description={
            canDelete
              ? "Nothing links to it, so it can go."
              : "It can’t be deleted while a contract, issue, file or anything else links to it."
          }
          actions={
            <Button
              variant="light"
              color="red"
              size="xs"
              disabled={!canDelete}
              onClick={() =>
                setConfirming({
                  label: "Delete",
                  icon: TrashIcon,
                  group: "destructive",
                  confirm: {
                    title: `Delete ${name}?`,
                    body: "Nothing links to it. Its contacts go with it, and it can’t be undone.",
                    action: "Delete",
                    loadingLabel: "Deleting…",
                    onConfirm: onDelete,
                  },
                })
              }
            >
              Delete…
            </Button>
          }
        />
      </Section>
      <ActionConfirm action={confirming} onClose={() => setConfirming(null)} />
      {open === "invite" && access && (
        <VendorInviteDialog
          vendorName={name}
          contacts={findInvitableContacts({ contacts, access })}
          onInvite={onInvite}
          onClose={close}
        />
      )}
      {open === "project" && projects && (
        <VendorProjectDialog
          vendorName={name}
          choices={projects.choices}
          maxName={projects.maxName}
          onAdd={projects.onAdd}
          onCreate={projects.onCreate}
          onClose={close}
        />
      )}
    </div>
  );
};

const describeMerge = (hasOthers: boolean, hasChanges: boolean) => {
  if (!hasOthers) {
    return "There’s no other vendor to merge it with.";
  }

  return hasChanges ? "Save your changes before merging." : "For a company that’s listed twice.";
};

const describeEndAccess = (people: number, invites: number, projects: number) => {
  const parts = [
    people > 0 && `signs out ${people === 1 ? "1 person" : `${people} people`}`,
    invites > 0 && `stops ${invites === 1 ? "1 invite" : `${invites} invites`}`,
    projects > 0 && `takes it off ${projects === 1 ? "1 project" : `${projects} projects`}`,
  ].filter((part) => part !== false);
  const sentence = new Intl.ListFormat("en").format(parts);

  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
};
