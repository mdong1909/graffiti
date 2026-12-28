import { AppLink } from "@graffiti/ui/AppLink";
import { EditableDescription } from "@graffiti/ui/editing/EditableDescription";
import { EditableVendor } from "@graffiti/ui/editing/EditableVendor";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import type { MarkColor } from "@graffiti/ui/Mark";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { ActionIcon, Group, Stack, Tooltip } from "@mantine/core";
import {
  ArrowUpRightIcon,
  EyeIcon,
  FilePlusIcon,
  PaperPlaneTiltIcon,
  ProhibitIcon,
  SignatureIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { CertificateButton, EarlierRequests, getLogs, Recipients } from "./app-signing";
import type { EstateFile } from "./estate-files";
import { formatDay } from "./filed-contracts";

type FileDetailsProps = {
  file: EstateFile;
  /** The ones there are to pick from. */
  vendors: ReadonlyArray<string>;
  onChange: (changes: Partial<EstateFile>) => void;
};

/** What's known, then who signs it, then what happened to its signatures once it's sent. */
export const FileDetails = (props: FileDetailsProps) => {
  const { file } = props;
  const isAsked = (file.signing?.signers.length ?? 0) > 0;

  return (
    <Stack gap="xl">
      <About key={file.id} {...props} />
      {file.signing && <Recipients file={file} />}
      {isAsked && <AuditLog file={file} />}
      <EarlierRequests file={file} />
    </Stack>
  );
};

const About = ({ file, vendors, onChange }: FileDetailsProps) => {
  const { description, vendor, signedOn, opensOn, addedOn, addedBy } = file;
  // A bid stays its vendor's.
  const isSealed = opensOn !== undefined;

  return (
    <Stack gap="md">
      {!isSealed && (
        <EditableDescription
          value={description}
          maxLength={2000}
          onSave={async (next) => {
            onChange({ description: next });

            return true;
          }}
        />
      )}
      <FactGrid
        groups={[
          [
            {
              label: "Vendor",
              value:
                vendor &&
                (isSealed ? (
                  vendor
                ) : (
                  <Group gap={4} wrap="nowrap">
                    <EditableVendor
                      value={vendor}
                      onSave={async (next) => {
                        onChange({ vendor: next || null });

                        return true;
                      }}
                    >
                      {(field) => field(vendors)}
                    </EditableVendor>
                    <Tooltip label="Open vendor">
                      <ActionIcon
                        component={AppLink}
                        href="/tools/vendors/page"
                        variant="subtle"
                        color="gray"
                        size="sm"
                        aria-label={`Open ${vendor}`}
                      >
                        <ArrowUpRightIcon size={14} />
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                )),
            },
            { label: "Signed", value: signedOn !== "" && formatDay(signedOn) },
            isSealed
              ? { label: "Opens", value: formatDay(opensOn) }
              : { label: "Added", value: `${formatDay(addedOn)} by ${addedBy}` },
          ],
        ]}
      />
    </Stack>
  );
};

/** What happened to its request for signatures, the newest first, with who did it and from which device and address. */
const AuditLog = ({ file }: Pick<FileDetailsProps, "file">) => (
  <Section title="Audit log" action={file.signing?.status === "signed" && <CertificateButton />}>
    <RowList bordered>
      {getLogs(file).map(({ kind, what, who, from, on }) => {
        const isOurs = kind === "created" || kind === "sent";

        return (
          <ListRow
            key={what}
            mark={<Mark size="sm" {...LOG_MARKS[kind]} />}
            title={isOurs ? `${what} by ${who}` : what}
            summary={isOurs ? from : `${who} · ${from}`}
            time={formatDay(on)}
          />
        );
      })}
    </RowList>
  </Section>
);

const LOG_MARKS: Record<
  ReturnType<typeof getLogs>[number]["kind"],
  { icon: Icon; color: MarkColor }
> = {
  created: { icon: FilePlusIcon, color: "gray" },
  sent: { icon: PaperPlaneTiltIcon, color: "blue" },
  opened: { icon: EyeIcon, color: "gray" },
  signed: { icon: SignatureIcon, color: "teal" },
  refused: { icon: ProhibitIcon, color: "red" },
};
