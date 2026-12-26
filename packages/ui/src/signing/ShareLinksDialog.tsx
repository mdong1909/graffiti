import type { TRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import { Group, Stack, Text } from "@mantine/core";
import { LinkSimpleIcon } from "@phosphor-icons/react";

import { CopyButton } from "../CopyButton.tsx";
import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { SignerDot } from "./SignerDot.tsx";

export type LinkedSigner = {
  id: string | number;
  label: string;
  color: TRecipientColor;
  link: string;
};

type ShareLinksDialogProps = {
  signers: ReadonlyArray<LinkedSigner>;
  opened: boolean;
  /** The page behind it is on its way out. */
  isLeaving?: boolean;
  onClose: () => void;
};

/** Everyone's own signing link, to copy straight after they're made. */
export const ShareLinksDialog = ({
  signers,
  opened,
  isLeaving = false,
  onClose,
}: ShareLinksDialogProps) => (
  <Dialog
    opened={opened}
    onClose={onClose}
    icon={LinkSimpleIcon}
    title="Share the signing links"
    description="Send each person their own link. No email goes out."
    note="They stay in the file’s details."
    footer={
      <>
        <CopyButton
          withText
          size="sm"
          label="Copy all"
          value={signers.map(({ label, link }) => `${label}: ${link}`).join("\n")}
        />
        <LoadingButton loading={isLeaving} loadingLabel="Closing…" onClick={onClose}>
          Done
        </LoadingButton>
      </>
    }
  >
    <FormSection>
      <Stack gap="md">
        {signers.map(({ id, label, color, link }) => (
          <Group key={id} gap="sm" wrap="nowrap" role="group" aria-label={label}>
            <SignerDot color={color} />
            <Stack gap={0} flex={1} miw={0}>
              <Text size="sm" fw={500} truncate>
                {label}
              </Text>
              <Text size="xs" c="dimmed" truncate>
                {link}
              </Text>
            </Stack>
            <CopyButton withText label="Copy link" value={link} />
          </Group>
        ))}
      </Stack>
    </FormSection>
  </Dialog>
);
