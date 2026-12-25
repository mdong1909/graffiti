import { usePhone } from "@graffiti/client/phone.ts";
import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { sortRows } from "@graffiti/shared/table/rows.ts";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { useTablePages } from "@graffiti/ui/tables/useTablePages";
import {
  Box,
  Button,
  CloseButton,
  FileButton,
  Group,
  Stack,
  TextInput,
  Title,
} from "@mantine/core";
import { FlagCheckeredIcon, MagnifyingGlassIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { AppSigning, AppSigningActions } from "./app-signing";
import { EditContractDialog } from "./edit-contract-dialog";
import { ESTATE_FILES, makeUpload, matchesFile } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { FILE_COLUMNS, getFileSortBy, PHONE_FILE_COLUMNS } from "./file-columns";
import { FileDetails } from "./file-details";
import { AREAS, FILED_CONTRACTS, TODAY } from "./filed-contracts";
import { ReadingPanel } from "./reading-panel";
import { DeleteFileDialog, TrashButton, TrashDialog } from "./trash";
import { usePdfText } from "./use-pdf-text";

type FilesListProps = {
  /** The file open in the panel at first. */
  startsAt?: string;
};

/** The files page as the app has it: a table, and a panel for the file that's open. */
export const FilesList = ({ startsAt }: FilesListProps) => {
  const isPhone = usePhone() === true;
  const pdfText = usePdfText(SAMPLES);

  const [all, setAll] = useState(ESTATE_FILES);
  const files = all.filter(({ deletedOn }) => deletedOn === "");
  const trashed = all.filter(({ deletedOn }) => deletedOn !== "");

  const [words, setWords] = useState("");
  const [sort, setSort] = useState<TableSort>({ key: "addedOn", isDescending: true });
  const [openId, setOpenId] = useState<string | null>(startsAt ?? null);
  const [dialog, setDialog] = useState<"edit" | "end" | "delete" | null>(null);
  const [isTrashOpen, setIsTrashOpen] = useState(false);

  const found = sortRows(
    files.filter((file) => matchesFile(file, pdfText.get(file.sample) ?? "", words)),
    getSortBy(sort.key),
    sort.isDescending,
  );
  const pages = useTablePages(found.length);

  const open = files.find(({ id }) => id === openId);
  const openIndex = found.findIndex(({ id }) => id === openId);
  // Not behind a dialog, where the arrow keys would change which file it is about.
  const canStep = dialog === null && openIndex !== -1;
  const previous = canStep ? found[openIndex - 1] : undefined;
  const next = canStep ? found[openIndex + 1] : undefined;

  const onChange = (id: string, changes: Partial<EstateFile>) =>
    setAll((every) => every.map((each) => (each.id === id ? { ...each, ...changes } : each)));

  const onUpload = (picked: ReadonlyArray<File>) =>
    setAll((every) => [
      ...picked.map(({ name }) => makeUpload(crypto.randomUUID(), name.replace(/\.pdf$/i, ""))),
      ...every,
    ]);

  // A file just deleted is still the one that was open, and would come back over the trash once it's restored.
  const onOpenTrash = () => {
    setOpenId(null);
    setIsTrashOpen(true);
  };

  return (
    <Box p={{ base: "md", sm: "xl" }}>
      <Stack gap="lg">
        <Group justify="space-between">
          <Title order={1}>Files</Title>
          <Group gap="sm">
            {trashed.length > 0 && <TrashButton onClick={onOpenTrash} />}
            <FileButton multiple accept="application/pdf" onChange={onUpload}>
              {(props) => (
                <Button {...props} leftSection={<UploadSimpleIcon size={16} />}>
                  Upload
                </Button>
              )}
            </FileButton>
          </Group>
        </Group>

        <TextInput
          aria-label="Search files"
          placeholder="Search anything, even inside PDFs"
          maw={480}
          leftSection={<MagnifyingGlassIcon size={16} />}
          rightSection={
            words && (
              <CloseButton size="sm" aria-label="Clear search" onClick={() => setWords("")} />
            )
          }
          value={words}
          onChange={(event) => setWords(event.currentTarget.value)}
        />

        <DataTable
          label="Files"
          columns={isPhone ? PHONE_COLUMNS : COLUMNS}
          rows={found.slice((pages.page - 1) * pages.perPage, pages.page * pages.perPage)}
          getName={({ name }) => name}
          sort={sort}
          onSortChange={setSort}
          openId={openId}
          onOpen={(id) => setOpenId(id === openId ? null : id)}
          footer={
            <>
              {found.length === 0 && (
                <EmptyNote icon={MagnifyingGlassIcon}>Nothing matches “{words.trim()}”</EmptyNote>
              )}
              <TablePages {...pages} />
            </>
          }
        />
      </Stack>

      {open && (
        <ReadingPanel
          file={open}
          isBehindDialog={dialog !== null}
          actions={<AppSigningActions file={open} />}
          details={
            <Stack gap="xl">
              <FileDetails
                file={open}
                onEdit={() => setDialog("edit")}
                onEnd={() => setDialog("end")}
                onDelete={() => setDialog("delete")}
                onConfirm={() => onChange(open.id, { confirmedBy: "You" })}
              />
              {open.signing && <AppSigning file={open} />}
            </Stack>
          }
          onPrevious={previous && (() => setOpenId(previous.id))}
          onNext={next && (() => setOpenId(next.id))}
          onClose={() => setOpenId(null)}
        />
      )}

      {open && dialog === "edit" && (
        <EditContractDialog
          contract={open}
          areas={AREAS}
          vendors={[...new Set(files.flatMap(({ vendor }) => vendor ?? []))].toSorted()}
          onSave={(changes) => {
            onChange(open.id, changes);
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}

      {open && dialog === "end" && (
        <ConfirmModal
          opened
          onClose={() => setDialog(null)}
          icon={FlagCheckeredIcon}
          title="Mark this contract ended?"
          action="Mark ended"
          onConfirm={async () => {
            onChange(open.id, { endedBy: "You" });
          }}
        >
          {open.name} moves to Ended from today. Its file stays here.
        </ConfirmModal>
      )}

      {open && dialog === "delete" && (
        <DeleteFileDialog
          files={[open]}
          onDelete={() => onChange(open.id, { deletedOn: TODAY })}
          onClose={() => setDialog(null)}
        />
      )}

      {isTrashOpen && (
        <TrashDialog
          files={trashed}
          onRestore={(id) => onChange(id, { deletedOn: "" })}
          onClose={() => setIsTrashOpen(false)}
        />
      )}
    </Box>
  );
};

// The app's table says nothing yet about a request that's still out.
const isUnsignedRequest = ({ signing }: EstateFile) =>
  signing !== null && signing.status !== "signed";

const hideRequestStatus = (columns: ReadonlyArray<TableColumn<EstateFile>>) =>
  columns.map((column) =>
    column.key === "status"
      ? {
          ...column,
          render: (file: EstateFile) => (isUnsignedRequest(file) ? null : column.render(file)),
        }
      : column,
  );

const COLUMNS = hideRequestStatus(FILE_COLUMNS);
const PHONE_COLUMNS = hideRequestStatus(PHONE_FILE_COLUMNS);

const getSortBy = (key: string) => (file: EstateFile) =>
  key === "status" && isUnsignedRequest(file) ? "" : getFileSortBy(key)(file);

const SAMPLES = FILED_CONTRACTS.map(({ id }) => ({ id, files: ["PDF"] }));
