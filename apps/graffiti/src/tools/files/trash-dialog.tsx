import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { RowList } from "@graffiti/ui/RowList";
import { Text } from "@mantine/core";
import { TrashIcon } from "@phosphor-icons/react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { TRASH_DAYS } from "./trash";
import type { FileRow } from "./views";
import { FileView } from "./views";

type TrashDialogProps = {
  files: ReadonlyArray<FileRow>;
  onClose: () => void;
};

/** The deleted files the viewer can still put back. */
export const TrashDialog = ({ files, onClose }: TrashDialogProps) => (
  <Dialog
    opened
    onClose={onClose}
    icon={TrashIcon}
    title="Trash"
    description={`Deleted files stay here for ${TRASH_DAYS} days.`}
  >
    {files.length === 0 ? (
      <EmptyNote icon={TrashIcon}>The trash is empty</EmptyNote>
    ) : (
      <RowList>
        {files.map((file) => (
          <TrashedFile key={file.id} file={file} />
        ))}
      </RowList>
    )}
  </Dialog>
);

const TrashedFile = ({ file }: { file: FileRow }) => {
  const fate = useFateClient();

  const restore = usePendingAction(async () => {
    await unwrapMutation(
      fate.mutations.file.restore({
        input: {
          id: file.id,
        },
        view: FileView,
      }),
    );
  });

  return (
    <ListRow
      title={file.name}
      summary={
        restore.error ? (
          <Text span inherit c="red">
            {restore.error}
          </Text>
        ) : (
          `${file.goneOn ? `Gone on ${formatDay(file.goneOn)}, deleted` : "Deleted"} by ${file.deletedBy ?? "someone"}`
        )
      }
      end={
        <LoadingButton
          size="compact-sm"
          variant="default"
          aria-label={`Restore ${file.name}`}
          loading={restore.pending}
          loadingLabel="Restoring…"
          onClick={() => restore.run()}
        >
          Restore
        </LoadingButton>
      }
    />
  );
};
