import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { EditableDescription } from "@graffiti/ui/editing/EditableDescription";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { Anchor, Stack, Text } from "@mantine/core";
import { Link } from "@void/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { useCurrentTeam } from "../../client/team/team-provider";
import { toHref } from "../../client/url/href";
import { formatIssuePath } from "../issues/paths";
import { formatTenderPath } from "../tenders/paths";
import { FileVendor } from "./file-vendor";
import type { UpdateFileInput } from "./schema";
import type { FileRow } from "./views";
import { FileView } from "./views";

type FileDetailsProps = {
  file: FileRow;
  onChanged: () => Promise<void>;
};

/** What's known about one file. Its description and vendor open for typing where they are. */
export const FileDetails = ({ file, onChanged }: FileDetailsProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();
  const [error, setError] = useState<string | null>(null);
  // A bid stays its vendor's.
  const canEdit = hasPermission(team.access, "files.tag") && file.tenderId === null;

  const save = async (changes: Omit<UpdateFileInput, "id">) => {
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.file.update({
          input: {
            id: file.id,
            ...changes,
          },
          view: FileView,
        }),
      );
    } catch (error_) {
      setError(AppError.parseError(error_).userMessage ?? "Couldn’t save it. Try again.");

      return false;
    }

    await onChanged();

    return true;
  };

  return (
    <Stack gap="md">
      {canEdit ? (
        <EditableDescription
          value={file.description}
          maxLength={2000}
          onSave={async (description) => await save({ description })}
        />
      ) : (
        file.description !== "" && <Text size="sm">{file.description}</Text>
      )}
      {error !== null && (
        <Text size="xs" role="alert" c="red">
          {error}
        </Text>
      )}
      <FactGrid
        groups={getFacts(
          file,
          file.vendor !== null &&
            file.vendorId !== null &&
            hasPermission(team.access, "vendors.view") ? (
            <FileVendor
              id={file.vendorId}
              name={file.vendor}
              onSave={
                canEdit ? async (vendor) => await save({ vendor: vendor || null }) : undefined
              }
            />
          ) : (
            file.vendor
          ),
        )}
      />
    </Stack>
  );
};

const getFacts = (file: FileRow, vendor: ReactNode) => {
  // The ones in a project are over the tags, with it.
  const issues = file.issues.filter(({ project }) => project === null);

  return [
    [
      { label: "Vendor", value: vendor },
      { label: "Signed", value: file.signedOn && formatDay(file.signedOn) },
      {
        label: issues.length === 1 ? "Issue" : "Issues",
        value: issues.length > 0 && (
          <Stack gap={2}>
            {issues.map(({ number, title }) => (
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
    ],
  ];
};
