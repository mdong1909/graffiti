import { AttachmentChip } from "@graffiti/ui/AttachmentChip";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Checkbox, FileButton, Group, Paper, Stack, TextInput } from "@mantine/core";
import { CameraIcon, CheckIcon, WarningIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { formatShortDay } from "../../../estate/days";
import { TODAY } from "../../files/parts/filed-contracts";
import type { Issue } from "../../issues/parts/estate-issues";
import { getFileIcon } from "../../issues/parts/file-rows";

type VisitRecorderProps = {
  visit: NonNullable<Issue["visit"]>;
  onRecord: (itemIds: ReadonlyArray<string>, doneOn: string, files: ReadonlyArray<string>) => void;
  /** Starts an issue about the same equipment. */
  onFoundProblem: () => void;
};

/**
 * Records a visit: everything is ticked and the date is today, so when that's right it takes one tap. What
 * wasn't done is unticked, and stays to do.
 */
export const VisitRecorder = ({ visit, onRecord, onFoundProblem }: VisitRecorderProps) => {
  const [skippedIds, setSkippedIds] = useState<ReadonlyArray<string>>([]);
  const [doneOn, setDoneOn] = useState(TODAY);
  const [files, setFiles] = useState<ReadonlyArray<string>>([]);

  const left = visit.items.filter((item) => item.doneOn === "");
  const ticked = left.filter(({ id }) => !skippedIds.includes(id));

  if (left.length === 0) {
    return (
      <Stack gap="sm" align="flex-start">
        <Notice tone="positive">
          {`Done ${formatShortDay(getLastDay(visit.items), TODAY)}. The next one is due ${formatShortDay(visit.nextOn, TODAY)}.`}
        </Notice>
        <ProblemButton onClick={onFoundProblem} />
      </Stack>
    );
  }

  return (
    <Paper withBorder radius="lg" p="md">
      <Stack gap="md">
        <Checkbox.Group
          label="What was done"
          value={ticked.map(({ id }) => id)}
          onChange={(ids) =>
            setSkippedIds(left.filter(({ id }) => !ids.includes(id)).map(({ id }) => id))
          }
        >
          <Stack gap="sm" pt="xs">
            {visit.items.map((item) =>
              item.doneOn === "" ? (
                <Checkbox key={item.id} value={item.id} label={item.name} />
              ) : (
                <Checkbox
                  key={item.id}
                  value={item.id}
                  checked
                  disabled
                  label={`${item.name}, done ${formatShortDay(item.doneOn, TODAY)}`}
                />
              ),
            )}
          </Stack>
        </Checkbox.Group>

        <TextInput
          type="date"
          label="Done on"
          max={TODAY}
          value={doneOn}
          onChange={(event) => setDoneOn(event.currentTarget.value)}
        />

        {files.length > 0 && (
          <Group gap={6}>
            {files.map((name) => (
              <AttachmentChip
                key={name}
                icon={getFileIcon(name)}
                name={name}
                onRemove={() => setFiles(files.filter((each) => each !== name))}
              />
            ))}
          </Group>
        )}

        <Button
          fullWidth
          leftSection={<CheckIcon size={16} />}
          disabled={ticked.length === 0 || doneOn === ""}
          onClick={() => {
            onRecord(
              ticked.map(({ id }) => id),
              doneOn,
              files,
            );
            setSkippedIds([]);
            setFiles([]);
          }}
        >
          {ticked.length === left.length
            ? "Record as done"
            : `Record ${ticked.length} of ${left.length} as done`}
        </Button>

        <Group gap="xs">
          <FileButton
            multiple
            accept="image/*,application/pdf"
            onChange={(added) => setFiles([...files, ...added.map(({ name }) => name)])}
          >
            {(props) => (
              <Button
                {...props}
                variant="default"
                size="compact-sm"
                leftSection={<CameraIcon size={14} />}
              >
                Add report or photo
              </Button>
            )}
          </FileButton>
          <ProblemButton onClick={onFoundProblem} />
        </Group>
      </Stack>
    </Paper>
  );
};

const ProblemButton = ({ onClick }: { onClick: () => void }) => (
  <Button
    variant="default"
    size="compact-sm"
    leftSection={<WarningIcon size={14} />}
    onClick={onClick}
  >
    Found a problem
  </Button>
);

const getLastDay = (items: VisitRecorderProps["visit"]["items"]) =>
  items
    .map((item) => item.doneOn)
    .toSorted()
    .at(-1) ?? "";
