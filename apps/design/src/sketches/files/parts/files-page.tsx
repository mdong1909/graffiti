import { usePhone } from "@graffiti/client/phone.ts";
import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { sortRows } from "@graffiti/shared/table/rows.ts";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import { SelectionBar } from "@graffiti/ui/tables/SelectionBar";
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
import {
  FlagCheckeredIcon,
  MagnifyingGlassIcon,
  SignatureIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { EditContractDialog } from "./edit-contract-dialog";
import {
  ESTATE_FILES,
  getMainAction,
  isWaitingForYou,
  makeUpload,
  matchesFile,
  signAsYou,
} from "./estate-files";
import type { EstateFile, MainAction } from "./estate-files";
import { FILE_COLUMNS, getFileSortBy, PHONE_FILE_COLUMNS } from "./file-columns";
import { FileDetails } from "./file-details";
import { FilePanel } from "./file-panel";
import { FileSigning } from "./file-signing";
import { AREAS, FILED_CONTRACTS, TODAY } from "./filed-contracts";
import { DeleteFileDialog, TrashButton, TrashDialog } from "./trash";
import { usePdfText } from "./use-pdf-text";

type FilesPageParts = {
  files: ReadonlyArray<EstateFile>;
  waiting: ReadonlyArray<EstateFile>;
  onSearch: (words: string) => void;
  onOpen: (id: string) => void;
  onSign: (id: string) => void;
};

type FilesPageProps = {
  /** What stands between the search and the table, to say what waits for the viewer. */
  renderLead: (parts: FilesPageParts) => ReactNode;
  /** Narrows the list before the search does. */
  isShown?: (file: EstateFile) => boolean;
};

/** Every file of the estate, uploaded or signed, as the admin sees it. */
export const FilesPage = ({ renderLead, isShown = () => true }: FilesPageProps) => {
  const isPhone = usePhone() === true;
  const pdfText = usePdfText(SAMPLES);

  const [all, setAll] = useState(ESTATE_FILES);
  const files = all.filter(({ deletedOn }) => deletedOn === "");
  const trashed = all.filter(({ deletedOn }) => deletedOn !== "");

  const [words, setWords] = useState("");
  const [sort, setSort] = useState<TableSort>({ key: "addedOn", isDescending: true });
  const [selectedIds, setSelectedIds] = useState<ReadonlyArray<string>>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"edit" | "end" | "delete" | null>(null);
  const [isTrashOpen, setIsTrashOpen] = useState(false);

  const found = sortRows(
    files.filter(
      (file) => isShown(file) && matchesFile(file, pdfText.get(file.sample) ?? "", words),
    ),
    getFileSortBy(sort.key),
    sort.isDescending,
  );
  const pages = useTablePages(found.length);
  const open = files.find(({ id }) => id === openId);
  const canRequestSelected = files
    .filter(({ id }) => selectedIds.includes(id))
    .every((file) => getMainAction(file) === "request");

  const onChange = (id: string, changes: Partial<EstateFile>) =>
    setAll((every) => every.map((each) => (each.id === id ? { ...each, ...changes } : each)));

  const onRequest = (ids: ReadonlyArray<string>) => {
    for (const id of ids) {
      onChange(id, {
        signing: {
          status: "draft",
          signers: [],
          togetherWith: ids.filter((other) => other !== id),
        },
      });
    }

    setSelectedIds([]);
  };

  const onSign = (id: string) => {
    const signing = files.find((file) => file.id === id)?.signing;

    if (signing) {
      onChange(id, signAsYou(signing));
    }
  };

  const onAction = (file: EstateFile, action: MainAction) => {
    if (action === "request") {
      onRequest([file.id]);
    }

    if (action === "sign") {
      onSign(file.id);
    }
  };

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

        {renderLead({
          files,
          waiting: files.filter(isWaitingForYou),
          onSearch: setWords,
          onOpen: setOpenId,
          onSign,
        })}

        <DataTable
          label="Files"
          columns={isPhone ? PHONE_FILE_COLUMNS : FILE_COLUMNS}
          rows={found.slice((pages.page - 1) * pages.perPage, pages.page * pages.perPage)}
          getName={({ name }) => name}
          sort={sort}
          onSortChange={setSort}
          {...(!isPhone && {
            selectedIds,
            onSelectedChange: setSelectedIds,
          })}
          openId={openId}
          onOpen={(id) => setOpenId(id === openId ? null : id)}
          footer={
            <>
              {found.length === 0 && (
                <EmptyNote icon={MagnifyingGlassIcon}>
                  {words.trim() === "" ? "Nothing here" : `Nothing matches “${words.trim()}”`}
                </EmptyNote>
              )}
              <SelectionBar
                count={selectedIds.length}
                note={!canRequestSelected && "Some are already out for signature or signed"}
                onClear={() => setSelectedIds([])}
              >
                <Button
                  size="compact-sm"
                  variant="default"
                  leftSection={<SignatureIcon size={14} />}
                  disabled={!canRequestSelected}
                  onClick={() => onRequest(selectedIds)}
                >
                  Request signatures
                </Button>
              </SelectionBar>
              <TablePages {...pages} />
            </>
          }
        />
      </Stack>

      {open && (
        <FilePanel
          file={open}
          isBehindDialog={dialog !== null}
          signing={
            <FileSigning
              file={open}
              together={files.filter(({ id }) => open.signing?.togetherWith.includes(id))}
              onOpen={setOpenId}
            />
          }
          details={
            <FileDetails
              file={open}
              onEdit={() => setDialog("edit")}
              onEnd={() => setDialog("end")}
              onDelete={() => setDialog("delete")}
              onConfirm={() => onChange(open.id, { confirmedBy: "You" })}
            />
          }
          onAction={(action) => onAction(open, action)}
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
          file={open}
          onDelete={() => {
            onChange(open.id, { deletedOn: TODAY, signing: null });
            setSelectedIds((ids) => ids.filter((id) => id !== open.id));
          }}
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

const SAMPLES = FILED_CONTRACTS.map(({ id }) => ({ id, files: ["PDF"] }));
