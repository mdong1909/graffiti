import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Button, TextInput } from "@mantine/core";
import { CalendarBlankIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import type { FileRow } from "./views";
import { FileView } from "./views";

type FileDateDialogProps = {
  file: Pick<FileRow, "id" | "name" | "addedOn">;
  onChanged: () => Promise<void>;
  onClose: () => void;
};

/** Says which day a file came in, for one uploaded later than that. */
export const FileDateDialog = ({ file, onChanged, onClose }: FileDateDialogProps) => {
  const fate = useFateClient();
  const [addedOn, setAddedOn] = useState(file.addedOn);

  const save = usePendingAction(async () => {
    try {
      await unwrapMutation(
        fate.mutations.file.update({
          input: {
            id: file.id,
            ...(addedOn !== file.addedOn && { addedOn }),
          },
          view: FileView,
        }),
      );
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t save it. Try again.";
    }

    await onChanged();
    onClose();
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={CalendarBlankIcon}
      title="Date added"
      description={file.name}
      error={save.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton type="submit" loading={save.pending} loadingLabel="Saving…">
            Save
          </LoadingButton>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        save.run();
      }}
    >
      <FormSection>
        <TextInput
          type="date"
          label="Added on"
          description="The day you got it, if that was before it was uploaded."
          required
          withAsterisk={false}
          data-autofocus
          value={addedOn}
          onChange={(event) => setAddedOn(event.currentTarget.value)}
        />
      </FormSection>
    </Dialog>
  );
};
