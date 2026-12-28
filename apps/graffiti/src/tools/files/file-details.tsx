import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { Badge } from "@graffiti/ui/Badge";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Anchor, Button, Group, Stack, Text } from "@mantine/core";
import { DownloadSimpleIcon, SparkleIcon, TagIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import type { ReactNode } from "react";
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
  tagEditor?: ReactNode;
  onEditCategories: () => void;
  onEditVendor: () => void;
  onEditDate: () => void;
};

/** What's known about one file, with the file to keep. */
export const FileDetails = ({
  file,
  tagEditor,
  onEditCategories,
  onEditVendor,
  onEditDate,
}: FileDetailsProps) => {
  const team = useCurrentTeam();
  const canManage = hasPermission(team.access, "files.manage");
  const canTag = hasPermission(team.access, "files.tag");

  return (
    <Stack gap="lg">
      {file.description !== "" && (
        <Group gap={6} wrap="nowrap" align="flex-start">
          {file.hasAiDescription && (
            <Text component="span" size="sm" c="dimmed">
              <SparkleIcon size={16} role="img" aria-label="AI-generated description" />
            </Text>
          )}
          <Text size="sm">{file.description}</Text>
        </Group>
      )}
      <FactGrid
        groups={getFacts(file, tagEditor, canTag ? { onEditVendor, onEditDate } : undefined)}
      />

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
            Edit tags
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
            : "Checks tags and insurance vendors. Keeps your edits.")}
      </Text>
    </Stack>
  );
};

const getFacts = (
  file: FileRow,
  tagEditor: ReactNode,
  edit: Pick<FileDetailsProps, "onEditVendor" | "onEditDate"> | undefined,
) => [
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
          {edit && file.tenderId === null && (
            <Button
              size="compact-xs"
              variant="subtle"
              color="gray"
              aria-label="Edit vendor"
              onClick={edit.onEditVendor}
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
      label: "Tags",
      value:
        tagEditor ??
        (file.categories.length + file.unsureCategories.length > 0 ? (
          <Group gap={6}>
            {file.categories.map((name) => (
              <Badge key={name}>{name}</Badge>
            ))}
            {file.unsureCategories.map((name) => (
              <Badge
                key={name}
                tone="warning"
                tip={`It may be ${name}, but the AI isn’t sure. Say which under Edit tags.`}
              >
                {`${name}?`}
              </Badge>
            ))}
          </Group>
        ) : (
          <NoValue>{file.areCategoriesChecked ? "None fit" : "None"}</NoValue>
        )),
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
      ? {
          label: "Added",
          value: (
            <Group gap={6}>
              {`${formatDay(file.addedOn)} by ${file.addedBy ?? "someone"}`}
              {edit && file.deletedOn === null && (
                <Button
                  size="compact-xs"
                  variant="subtle"
                  color="gray"
                  aria-label="Edit date added"
                  onClick={edit.onEditDate}
                >
                  Edit
                </Button>
              )}
            </Group>
          ),
        }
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
