import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { DateRangeInput } from "@graffiti/ui/forms/DateRangeInput";
import { FormSection } from "@graffiti/ui/FormSection";
import { Autocomplete, Button, Select, Stack, Textarea, TextInput } from "@mantine/core";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { useCurrentTeam } from "../../client/team/team-provider";
import type { UpdateFileInput } from "./schema";
import type { FileRow } from "./views";
import { FileView } from "./views";

type EditFileDialogProps = {
  file: FileRow;
  areas: ReadonlyArray<string>;
  vendors: ReadonlyArray<string>;
  onClose: () => void;
};

export const EditFileDialog = ({ file, areas, vendors, onClose }: EditFileDialogProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();
  const canManage = hasPermission(team.currentTeamRole, "files.manage");

  // What the form opened with, so only what the person changed is sent.
  const [initial] = useState(() => toForm(file));
  const [form, setForm] = useState(initial);
  const hasNewDates = form.start !== initial.start || form.end !== initial.end;
  const isBackwards = form.start !== "" && form.end !== "" && form.end < form.start;

  const save = usePendingAction(async () => {
    const changes = getChanges(initial, form);

    if (Object.keys(changes).length > 0) {
      await unwrapMutation(
        fate.mutations.file.update({
          input: {
            id: file.id,
            ...changes,
          },
          view: FileView,
        }),
      );
    }

    onClose();
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={PencilSimpleIcon}
      title="Edit file"
      note={hasNewDates && "Saving also confirms the dates"}
      error={save.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={save.pending}
            disabled={form.name.trim() === "" || isBackwards}
          >
            Save
          </Button>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        save.run();
      }}
    >
      <FormSection>
        <Stack gap="md">
          <TextInput
            label="Name"
            maxLength={255}
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.currentTarget.value })}
          />
          <Textarea
            label="Description"
            autosize
            minRows={2}
            maxLength={2000}
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.currentTarget.value })}
          />
          <Autocomplete
            label="Vendor"
            maxLength={255}
            data={[...vendors]}
            value={form.vendor}
            onChange={(vendor) => setForm({ ...form, vendor })}
          />
          <Select
            label="Area of work"
            placeholder="None"
            allowDeselect={false}
            data={[...areas]}
            value={form.area}
            onChange={(area) => setForm({ ...form, area })}
          />
          {canManage && (
            <DateRangeInput
              label="First and last day"
              value={form}
              onChange={({ start, end }) => setForm({ ...form, start, end })}
              terms={TERMS}
            />
          )}
        </Stack>
      </FormSection>
    </Dialog>
  );
};

const toForm = (file: FileRow) => ({
  name: file.name,
  description: file.description,
  vendor: file.vendor ?? "",
  area: file.area,
  start: file.startsOn ?? "",
  end: file.endsOn ?? "",
});

type FileForm = ReturnType<typeof toForm>;

const getChanges = (
  initial: FileForm,
  { name, description, vendor, area, start, end }: FileForm,
): Omit<UpdateFileInput, "id"> => ({
  ...(name !== initial.name && { name }),
  ...(description !== initial.description && { description }),
  ...(vendor !== initial.vendor && { vendor: vendor.trim() || null }),
  ...(area !== null && area !== initial.area && { area }),
  ...((start !== initial.start || end !== initial.end) && {
    dates: {
      startsOn: start || null,
      endsOn: end || null,
    },
  }),
});

const TERMS = [
  { months: 12, label: "1 year" },
  { months: 24, label: "2 years" },
];
