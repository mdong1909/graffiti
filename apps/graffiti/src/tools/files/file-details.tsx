import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { Badge } from "@graffiti/ui/Badge";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Anchor, Button, Group, Stack, Text } from "@mantine/core";
import { DownloadSimpleIcon, TagIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { useCurrentTeam } from "../../client/team/team-provider";
import { toHref } from "../../client/url/href";
import { formatIssuePath } from "../issues/paths";
import { formatTenderPath } from "../tenders/paths";
import { formatVendorPath } from "../vendors/paths";
import { formatDownloadPath } from "./paths";
import type { FileRow } from "./views";

type FileDetailsProps = {
  file: FileRow;
  onEditCategories: () => void;
  onEditVendor: () => void;
};

/** What's known about one file, with the file to keep. */
export const FileDetails = ({ file, onEditCategories, onEditVendor }: FileDetailsProps) => {
  const team = useCurrentTeam();
  const canManage = hasPermission(team.access, "files.manage");
  const canTag = hasPermission(team.access, "files.tag");

  return (
    <Stack gap="lg">
      {file.description !== "" && <Text size="sm">{file.description}</Text>}
      <FactGrid groups={getFacts(file, canTag ? onEditVendor : undefined)} />
      {file.filingNotes && (
        <Text size="sm" c="dimmed">
          AI review · {file.filingNotes}
        </Text>
      )}
      {file.example && <Text size="sm">Remembered for this estate · {file.example}</Text>}
      <Group grow gap="sm">
        {file.lockedUntil === null && file.envelopeStatus !== "COMPLETED" && (
          <Button
            component="a"
            href={formatDownloadPath(file.pdfId)}
            download
            variant="default"
            leftSection={<DownloadSimpleIcon size={16} />}
          >
            Download
          </Button>
        )}
        {canManage && (
          <Button variant="default" leftSection={<TagIcon size={16} />} onClick={onEditCategories}>
            Edit categories
          </Button>
        )}
      </Group>
      {canManage && !file.isPhoto && !file.tenderId && !file.deletedOn && (
        <CheckFiling key={file.id} id={file.id} />
      )}
    </Stack>
  );
};

const CheckFiling = ({ id }: { id: string }) => {
  const [queued, setQueued] = useState(false);
  const fate = useFateClient();
  const check = usePendingAction(async () => {
    try {
      await unwrapMutation(fate.mutations.file.recheck({ input: { id }, view: { id: true } }));
      setQueued(true);
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t start the review.";
    }
  });
  return (
    <Stack gap={4}>
      <Button
        variant="subtle"
        size="compact-sm"
        loading={check.pending}
        disabled={queued}
        onClick={() => check.run()}
      >
        Check filing again
      </Button>
      <Text size="xs" c={check.error ? "red" : "dimmed"}>
        {check.error ??
          (queued
            ? "Review queued. Refresh Files in a moment to see the results."
            : "Checks categories and insurance vendors. Keeps your edits.")}
      </Text>
    </Stack>
  );
};

const getFacts = (file: FileRow, onEditVendor: (() => void) | undefined) => [
  [
    {
      label: "Vendor",
      value: (
        <Group gap={6}>
          {file.vendorId === null ? (
            <NoValue>Not known</NoValue>
          ) : (
            <Anchor component={Link} href={toHref(formatVendorPath(file.vendorId))} inherit>
              {file.vendor}
            </Anchor>
          )}
          {/* A bid stays its vendor’s. */}
          {onEditVendor && file.tenderId === null && (
            <Button
              size="compact-xs"
              variant="subtle"
              color="gray"
              aria-label="Edit vendor"
              onClick={onEditVendor}
            >
              Edit
            </Button>
          )}
        </Group>
      ),
    },
    {
      label: "Broker",
      value: file.brokerId && (
        <Anchor component={Link} href={toHref(formatVendorPath(file.brokerId))} inherit>
          {file.broker}
        </Anchor>
      ),
    },
    {
      label: "Categories",
      value:
        file.categories.length + file.unsureCategories.length > 0 ? (
          <Group gap={6}>
            {file.categories.map((name) => (
              <Badge key={name}>{name}</Badge>
            ))}
            {file.unsureCategories.map((name) => (
              <Badge
                key={name}
                tone="warning"
                tip={`It may be ${name}, but the AI isn’t sure. Say which under Edit categories.`}
              >
                {`${name}?`}
              </Badge>
            ))}
          </Group>
        ) : (
          <NoValue>{file.areCategoriesChecked ? "None fit" : "None"}</NoValue>
        ),
    },
    {
      label: file.issues.length === 1 ? "Issue" : "Issues",
      value: file.issues.length > 0 && (
        <Stack gap={2}>
          {file.issues.map(({ number, title }) => (
            <Anchor key={number} component={Link} href={toHref(formatIssuePath(number))} inherit>
              {`#${number} ${title}`}
            </Anchor>
          ))}
        </Stack>
      ),
    },
    file.tenderId === null
      ? { label: "Added", value: `${formatDay(file.addedOn)} by ${file.addedBy ?? "someone"}` }
      : {
          label: "Bid for",
          value: (
            <Anchor component={Link} href={toHref(formatTenderPath(file.tenderId))} inherit>
              See the tender
            </Anchor>
          ),
        },
    // A bid is added on the day it opens.
    {
      label: file.lockedUntil === null ? "Opened" : "Opens",
      value: file.tenderId !== null && formatDay(file.addedOn),
    },
    { label: "Signed", value: file.signedOn && formatDay(file.signedOn) },
  ],
];
