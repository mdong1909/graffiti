import { RecipientStatusType } from "@graffiti/client/recipient-type.ts";
import { Badge } from "@graffiti/ui/Badge";
import type { BadgeTone } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { Notice } from "@graffiti/ui/Notice";
import { RecipientAvatar } from "@graffiti/ui/people/RecipientAvatar";
import { Anchor, Group, Stack, Text } from "@mantine/core";
import { SignatureIcon } from "@phosphor-icons/react";

import type { EstateFile, Signer } from "./estate-files";
import { formatDay } from "./filed-contracts";

type FileSigningProps = {
  file: EstateFile;
  /** The other files sent in the same request. */
  together: ReadonlyArray<EstateFile>;
  onOpen: (id: string) => void;
};

/** Who has to sign a file, in order, and how far they've got. */
export const FileSigning = ({ file: { signing }, together, onOpen }: FileSigningProps) => {
  if (!signing || signing.signers.length === 0) {
    return (
      <EmptyNote icon={SignatureIcon}>
        {signing
          ? "This request is a draft. Nobody has been asked yet"
          : "Nobody has been asked to sign this"}
      </EmptyNote>
    );
  }

  return (
    <Stack gap="lg">
      {signing.reason && (
        <Notice tone="danger" title="Refused">
          {signing.reason}
        </Notice>
      )}
      <Stack gap="md">
        {signing.signers.map((signer) => (
          <SignerRow key={signer.email} signer={signer} />
        ))}
      </Stack>
      {together.length > 0 && (
        <Stack gap={4}>
          <Text size="xs" c="dimmed">
            Sent together with
          </Text>
          {together.map(({ id, name }) => (
            <Anchor key={id} component="button" size="sm" ta="left" onClick={() => onOpen(id)}>
              {name}
            </Anchor>
          ))}
        </Stack>
      )}
    </Stack>
  );
};

const SignerRow = ({ signer }: { signer: Signer }) => {
  const { label, tone, status } = SIGNER_STATES[signer.state];

  return (
    <Group gap="sm" wrap="nowrap">
      <RecipientAvatar recipient={signer} status={status} size={28} />
      <Stack gap={0} miw={0} flex={1}>
        <Text size="sm" fw={500} truncate>
          {signer.name}
        </Text>
        <Text size="xs" c="dimmed" truncate>
          {signer.on === "" ? signer.email : formatDay(signer.on)}
        </Text>
      </Stack>
      <Badge tone={tone} size="xs">
        {label}
      </Badge>
    </Group>
  );
};

const SIGNER_STATES = {
  signed: { label: "Signed", tone: "positive", status: RecipientStatusType.COMPLETED },
  asked: { label: "Their turn", tone: "info", status: RecipientStatusType.WAITING },
  later: { label: "Later", tone: "neutral", status: RecipientStatusType.UNSIGNED },
  refused: { label: "Refused", tone: "danger", status: RecipientStatusType.REJECTED },
} satisfies Record<
  Signer["state"],
  { label: string; tone: BadgeTone; status: RecipientStatusType }
>;
