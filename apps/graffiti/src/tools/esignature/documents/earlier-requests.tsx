import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { SkeletonRows } from "@graffiti/ui/loading/Skeletons";
import { Section } from "@graffiti/ui/Section";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { ActionIcon, Group, Stack, Text, Tooltip } from "@mantine/core";
import { ScrollIcon } from "@phosphor-icons/react";
import { Suspense, useState } from "react";

import { useSession } from "~/client/auth/session";

import { DocumentLogsDialog } from "./document-logs-dialog";
import { RecipientList } from "./document-page-view-recipients";
import { DocumentStatusBadge } from "./document-status";
import { useDocumentEnvelope } from "./use-document-envelope";

type EarlierRequestsProps = {
  /** The newest first. */
  envelopeIds: ReadonlyArray<string>;
};

/** The requests a file had before its last one, each with who was asked and what came of it. */
export const EarlierRequests = ({ envelopeIds }: EarlierRequestsProps) => (
  <Section title="Earlier requests">
    <Stack gap="lg">
      {envelopeIds.map((envelopeId) => (
        <Suspense
          key={envelopeId}
          fallback={<SkeletonRows columns={1} count={1} avatar={28} lines={[180, 120]} />}
        >
          <EarlierRequest envelopeId={envelopeId} />
        </Suspense>
      ))}
    </Stack>
  </Section>
);

const EarlierRequest = ({ envelopeId }: { envelopeId: string }) => {
  const { user } = useSession();
  const { timeZone } = useTimeClock();
  const { envelope } = useDocumentEnvelope(envelopeId);
  const [isLogsOpen, setIsLogsOpen] = useState(false);

  if (!envelope) {
    return null;
  }

  return (
    <Stack gap="xs">
      <Group gap="xs" wrap="nowrap">
        <DocumentStatusBadge status={envelope.status} />
        <Text size="sm" c="dimmed" truncate>
          Started {formatDate(envelope.createdAt, { timeZone })} by{" "}
          {envelope.user.name || envelope.user.email}
        </Text>
        <Tooltip label="Audit logs">
          <ActionIcon
            variant="subtle"
            color="gray"
            ml="auto"
            aria-label="Audit logs of this request"
            onClick={() => setIsLogsOpen(true)}
          >
            <ScrollIcon size={16} />
          </ActionIcon>
        </Tooltip>
      </Group>
      <RecipientList envelope={envelope} />
      <DocumentLogsDialog
        envelope={envelope}
        userId={user.id}
        open={isLogsOpen}
        onOpenChange={setIsLogsOpen}
      />
    </Stack>
  );
};
