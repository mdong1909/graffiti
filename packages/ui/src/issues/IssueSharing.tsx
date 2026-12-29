import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, Group, Menu } from "@mantine/core";
import { CaretDownIcon, EyeSlashIcon, ShareNetworkIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { ConfirmModal } from "../ConfirmModal.tsx";
import { Dialog } from "../Dialog.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { WhatTheySee } from "./WhatTheySee.tsx";

type SharingVendor = {
  id: string;
  name: string;
};

type SharedVendor = SharingVendor & { isTheirs: boolean; isOnProject?: boolean };

type IssueSharingProps = {
  /**
   * The ones it's shared with. `isTheirs` when one of them opened it, which can't be taken back, and `isOnProject` when
   * they see it through its project as well.
   */
  shared: ReadonlyArray<SharedVendor>;
  /** The ones it can be shared with. */
  vendors: ReadonlyArray<SharingVendor>;
  /** Opens an `IssueShareDialog`. */
  onShare: (vendor: SharingVendor) => void;
  /** Resolves to why it didn't work, or nothing when it did. */
  onStop: (vendorId: string) => Promise<PendingActionOutcome>;
};

/** The vendors whose people see an issue, each to stop sharing with, and the others to share it with. */
export const IssueSharing = ({ shared, vendors, onShare, onStop }: IssueSharingProps) => {
  const [stopping, setStopping] = useState<SharedVendor | null>(null);
  const others = vendors.filter(({ id }) => !shared.some((each) => each.id === id));

  return (
    <Group gap={4} ml={-8}>
      {shared.map((vendor) => (
        <Menu key={vendor.id} position="bottom-start">
          <Menu.Target>
            <Button
              variant="subtle"
              color="gray"
              size="compact-sm"
              maw="100%"
              rightSection={<CaretDownIcon size={12} />}
            >
              {vendor.name}
            </Button>
          </Menu.Target>
          <Menu.Dropdown>
            {vendor.isTheirs ? (
              <Menu.Label>They opened this issue, so they always see it</Menu.Label>
            ) : (
              <Menu.Item
                leftSection={<EyeSlashIcon size={14} />}
                onClick={() => setStopping(vendor)}
              >
                Stop sharing…
              </Menu.Item>
            )}
          </Menu.Dropdown>
        </Menu>
      ))}
      {others.length > 0 && (
        <Menu position="bottom-start">
          <Menu.Target>
            <Button
              variant="subtle"
              color="gray"
              size="compact-sm"
              leftSection={<ShareNetworkIcon size={16} />}
            >
              Share with a vendor
            </Button>
          </Menu.Target>
          <Menu.Dropdown>
            {others.map((vendor) => (
              <Menu.Item key={vendor.id} onClick={() => onShare(vendor)}>
                {vendor.name}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      )}
      <ConfirmModal
        opened={stopping !== null}
        onClose={() => setStopping(null)}
        icon={EyeSlashIcon}
        title={`Stop sharing with ${stopping?.name}?`}
        action="Stop sharing"
        loadingLabel="Stopping…"
        onConfirm={async () => (stopping === null ? null : await onStop(stopping.id))}
      >
        {stopping?.isOnProject
          ? "They will still see it, because they’re on its project."
          : "They won’t see this issue or its files any more, except files they uploaded. If one of them owns it, it goes to whoever gets new issues."}
      </ConfirmModal>
    </Group>
  );
};

type IssueShareDialogProps = {
  vendorName: string;
  /** The names of the files they will see. */
  fileNames: ReadonlyArray<string>;
  commentCount: number;
  /** Resolves to why it didn't work, or nothing when it did. */
  onShare: () => Promise<PendingActionOutcome>;
  onClose: () => void;
};

/** What a vendor's people will see of an issue, to check before it's shared with them. */
export const IssueShareDialog = ({
  vendorName,
  fileNames,
  commentCount,
  onShare,
  onClose,
}: IssueShareDialogProps) => {
  const sharing = usePendingAction(async () => {
    const problem = await onShare();

    if (!problem) {
      onClose();
    }

    return problem;
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      size="xs"
      icon={ShareNetworkIcon}
      title={`Share with ${vendorName}?`}
      error={sharing.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            loading={sharing.pending}
            loadingLabel="Sharing…"
            onClick={() => sharing.run()}
          >
            Share
          </LoadingButton>
        </>
      }
    >
      <WhatTheySee who="Their people" commentCount={commentCount} fileNames={fileNames} />
    </Dialog>
  );
};
