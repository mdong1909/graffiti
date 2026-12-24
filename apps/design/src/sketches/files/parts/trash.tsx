import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { Dialog } from "@graffiti/ui/Dialog";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Button } from "@mantine/core";
import { TrashIcon } from "@phosphor-icons/react";

import type { EstateFile } from "./estate-files";
import { formatDay } from "./filed-contracts";

const TRASH_DAYS = 30;

/** A file that was signed or ever sent for signatures stays. */
export const canDeleteFile = ({ signing }: EstateFile) =>
  signing === null || signing.status === "draft";

export const TrashButton = ({ onClick }: { onClick: () => void }) => (
  <Button variant="subtle" color="gray" leftSection={<TrashIcon size={16} />} onClick={onClick}>
    Trash
  </Button>
);

type DeleteFileDialogProps = {
  file: EstateFile;
  onDelete: () => void;
  onClose: () => void;
};

export const DeleteFileDialog = ({ file, onDelete, onClose }: DeleteFileDialogProps) => (
  <ConfirmModal
    opened
    onClose={onClose}
    title="Delete this file?"
    action="Delete"
    onConfirm={async () => {
      onDelete();
    }}
  >
    {file.name} goes to the trash for {TRASH_DAYS} days, then it’s gone for good.
    {file.signing?.status === "draft" && " It also comes out of its draft request for signatures."}
  </ConfirmModal>
);

type TrashDialogProps = {
  files: ReadonlyArray<EstateFile>;
  onRestore: (id: string) => void;
  onClose: () => void;
};

/** The deleted files, to put back. */
export const TrashDialog = ({ files, onRestore, onClose }: TrashDialogProps) => (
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
        {files.map(({ id, name, deletedOn }) => (
          <ListRow
            key={id}
            title={name}
            summary={`Gone on ${formatDay(getGoneOn(deletedOn))}, deleted by You`}
            end={
              <Button
                size="compact-sm"
                variant="default"
                aria-label={`Restore ${name}`}
                onClick={() => onRestore(id)}
              >
                Restore
              </Button>
            }
          />
        ))}
      </RowList>
    )}
  </Dialog>
);

const getGoneOn = (deletedOn: string) =>
  new Date(Date.parse(deletedOn) + TRASH_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
