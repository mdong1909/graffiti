import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppLink } from "@graffiti/ui/AppLink";
import { Badge } from "@graffiti/ui/Badge";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { Notice } from "@graffiti/ui/Notice";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Anchor, Button, Group, Stack, Text } from "@mantine/core";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { useCurrentTeam } from "../../client/team/team-provider";
import { RequestSignaturesButton } from "../esignature/documents/request-signatures-button";
import { formatDocumentEditPath, formatDocumentPath } from "../esignature/paths";
import { formatDay } from "./format-day";
import { getMissing } from "./get-missing";
import type { FileRow } from "./views";
import { FileView } from "./views";

type FileDetailsProps = {
  file: FileRow;
  onEdit: () => void;
  onEnd: () => void;
  onDelete: () => void;
};

/** What's known about one file, and what the viewer may do with it. */
export const FileDetails = ({ file, onEdit, onEnd, onDelete }: FileDetailsProps) => {
  const team = useCurrentTeam();
  const canTag = hasPermission(team.currentTeamRole, "files.tag");
  const canManage = hasPermission(team.currentTeamRole, "files.manage");
  const canSend = hasPermission(team.currentTeamRole, "esignature.send");
  const missing = getMissing(file);

  return (
    <Stack gap="lg">
      {file.description !== "" && <Text size="sm">{file.description}</Text>}
      <FactGrid groups={getFacts(file)} />
      <Stack gap="sm">
        {canSend && canRequestSignatures(file) && <RequestSignaturesButton fileId={file.id} />}
        {canSend && file.envelopeId && file.envelopeStatus === "DRAFT" && (
          <Button component={AppLink} href={formatDocumentEditPath(file.envelopeId)}>
            Continue draft
          </Button>
        )}
        {missing.length > 0 && (
          <Notice tone="warning">Still missing: {WORDS.format(missing)}</Notice>
        )}
        {canManage && hasUncheckedDates(file) && <ConfirmDates file={file} />}
        <Group grow gap="sm">
          {canTag && (
            <Button variant="default" onClick={onEdit}>
              Edit
            </Button>
          )}
          {canManage && file.status === "ongoing" && (
            <Button variant="default" onClick={onEnd}>
              Mark ended
            </Button>
          )}
          {file.canDelete && (
            <Button variant="default" onClick={onDelete}>
              Delete
            </Button>
          )}
        </Group>
        {file.envelopeId && (
          <Anchor component={AppLink} href={formatDocumentPath(file.envelopeId)} size="sm">
            Signing history
          </Anchor>
        )}
      </Stack>
    </Stack>
  );
};

const ConfirmDates = ({ file }: Pick<FileDetailsProps, "file">) => {
  const fate = useFateClient();

  const confirm = usePendingAction(async () => {
    await unwrapMutation(
      fate.mutations.file.confirmDates({
        input: {
          id: file.id,
          dates: {
            startsOn: file.startsOn,
            endsOn: file.endsOn,
          },
        },
        view: FileView,
      }),
    );
  });

  return (
    <Notice
      tone="info"
      action={
        <Button size="compact-sm" loading={confirm.pending} onClick={() => confirm.run()}>
          Confirm
        </Button>
      }
    >
      Are these dates right?
      {confirm.error && (
        <Text size="sm" c="red">
          {confirm.error}
        </Text>
      )}
    </Notice>
  );
};

/** It isn't signed, and its last request, if there was one, was refused or cancelled. */
const canRequestSignatures = ({ signedOn, envelopeStatus }: FileRow) =>
  signedOn === null &&
  (envelopeStatus === null || envelopeStatus === "REJECTED" || envelopeStatus === "CANCELLED");

/** It has dates that nobody has confirmed. */
export const hasUncheckedDates = ({ startsOn, endsOn, areDatesConfirmed }: FileRow) =>
  !areDatesConfirmed && (startsOn !== null || endsOn !== null);

const getFacts = (file: FileRow) => [
  [
    { label: "Starts", value: <ContractDay day={file.startsOn} /> },
    { label: "Ends", value: <ContractDay day={file.endsOn} /> },
    {
      label: "Dates",
      value: (hasUncheckedDates(file) || file.areDatesConfirmed) && <DatesCheck file={file} />,
    },
  ],
  [
    { label: "Vendor", value: file.vendor ?? <NoValue>Not known</NoValue> },
    { label: "Area", value: file.area ?? <NoValue>Not known</NoValue> },
    { label: "Added", value: `${formatDay(file.addedOn)} by ${file.addedBy ?? "someone"}` },
    { label: "Signed", value: file.signedOn && formatDay(file.signedOn) },
    {
      label: "Ended by",
      value: file.endedOn && `${file.endedBy ?? "Someone"}, ${formatDay(file.endedOn)}`,
    },
  ],
];

const DatesCheck = ({ file }: Pick<FileDetailsProps, "file">) =>
  file.areDatesConfirmed ? (
    <>Confirmed by {file.datesConfirmedBy ?? "someone"}</>
  ) : (
    <Badge tone="warning" size="xs">
      Not confirmed
    </Badge>
  );

const ContractDay = ({ day }: { day: string | null }) =>
  day === null ? <NoValue>No date</NoValue> : formatDay(day);

const WORDS = new Intl.ListFormat("en-US");
