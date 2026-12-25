import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Button, Group, Stack, Text } from "@mantine/core";
import { DownloadSimpleIcon } from "@phosphor-icons/react";

import { useCurrentTeam } from "../../client/team/team-provider";
import { formatDay } from "./format-day";
import { formatDownloadPath } from "./paths";
import type { FileRow } from "./views";

type FileDetailsProps = {
  file: FileRow;
  onEnd: () => void;
};

/** What's known about one file, with its PDF to keep. */
export const FileDetails = ({ file, onEnd }: FileDetailsProps) => {
  const team = useCurrentTeam();
  const canManage = hasPermission(team.currentTeamRole, "files.manage");

  return (
    <Stack gap="lg">
      {file.description !== "" && <Text size="sm">{file.description}</Text>}
      <FactGrid groups={getFacts(file)} />
      <Group grow gap="sm">
        <Button
          component="a"
          href={formatDownloadPath(file.pdfId)}
          download
          variant="default"
          leftSection={<DownloadSimpleIcon size={16} />}
        >
          Download
        </Button>
        {canManage && file.status === "ongoing" && (
          <Button variant="default" onClick={onEnd}>
            Mark ended
          </Button>
        )}
      </Group>
    </Stack>
  );
};

const getFacts = (file: FileRow) => [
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
