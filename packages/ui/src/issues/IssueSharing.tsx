import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, Group, Menu, Stack, Text } from "@mantine/core";
import { CaretDownIcon, EyeSlashIcon, ShareNetworkIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { ConfirmModal } from "../ConfirmModal.tsx";
import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";

type SharingVendor = {
  id: string;
  name: string;
};

type IssueSharingProps = {
  /** The ones whose people see the issue. `isTheirs` when one of them opened it, which can't be taken back. */
  shared: ReadonlyArray<SharingVendor & { isTheirs: boolean }>;
  /** The ones it can be shared with. */
  vendors: ReadonlyArray<SharingVendor>;
  /** Opens an `IssueShareDialog`. */
  onShare: (vendor: SharingVendor) => void;
  /** Resolves to why it didn't work, or nothing when it did. */
  onStop: (vendorId: string) => Promise<PendingActionOutcome>;
};

/** The vendors whose people see an issue, each to stop sharing with, and the others to share it with. */
export const IssueSharing = ({ shared, vendors, onShare, onStop }: IssueSharingProps) => {
  const [stopping, setStopping] = useState<SharingVendor | null>(null);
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
        They won’t see this issue or its files any more, except files they uploaded. If one of them
        owns it, it goes to whoever gets new issues.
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
      <FormSection>
        <Text size="sm">
          Their people will see this issue’s whole history, with{" "}
          <strong>{commentCount === 1 ? "1 comment" : `${commentCount} comments`}</strong>, and
          whatever is added later. Tenders, bids and signing stay hidden.
        </Text>
      </FormSection>
      {fileNames.length > 0 && (
        <FormSection title={fileNames.length === 1 ? "1 file" : `${fileNames.length} files`}>
          <Stack gap={4}>
            {fileNames.map((name, index) => (
              <Text key={index} size="sm">
                {name}
              </Text>
            ))}
          </Stack>
        </FormSection>
      )}
    </Dialog>
  );
};
