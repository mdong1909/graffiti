import { usePhone } from "@graffiti/client/phone.ts";
import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { sortRows } from "@graffiti/shared/table/rows.ts";
import { AppLink } from "@graffiti/ui/AppLink";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { useTablePages } from "@graffiti/ui/tables/useTablePages";
import {
  Anchor,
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

import type { SketchInfo } from "../sketch";
import { EditContractDialog } from "./parts/edit-contract-dialog";
import { ESTATE_FILES, makeUpload, matchesFile } from "./parts/estate-files";
import type { EstateFile } from "./parts/estate-files";
import { FILE_COLUMNS, getFileSortBy, PHONE_FILE_COLUMNS } from "./parts/file-columns";
import { FileDetails } from "./parts/file-details";
import { AREAS, FILED_CONTRACTS, TODAY } from "./parts/filed-contracts";
import { ReadingPanel } from "./parts/reading-panel";
import { DeleteFileDialog, TrashButton, TrashDialog } from "./parts/trash";
import { usePdfText } from "./parts/use-pdf-text";

export const sketch: SketchInfo = {
  title: "Files list",
  summary:
    "Every upload and signed contract in one table, with one search over everything in it and inside the PDFs. A row opens its PDF in a panel beside the table, with its details on a second tab. A click outside closes it, and another row changes what’s in it. A file that was never sent can be deleted, and stays in the trash for 30 days.",
  tradeOff:
    "Nothing to learn but a search box, though there is no list of the contracts that need checking.",
  status: "mirror",
  order: 1,
};

export const Sketch = () => {
  const isPhone = usePhone() === true;
  const pdfText = usePdfText(SAMPLES);

  const [all, setAll] = useState(FILES);
  const files = all.filter(({ deletedOn }) => deletedOn === "");
  const trashed = all.filter(({ deletedOn }) => deletedOn !== "");

  const [words, setWords] = useState("");
  const [sort, setSort] = useState<TableSort>({ key: "addedOn", isDescending: true });
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"edit" | "end" | "delete" | null>(null);
  const [isTrashOpen, setIsTrashOpen] = useState(false);

  const found = sortRows(
    files.filter((file) => matchesFile(file, pdfText.get(file.sample) ?? "", words)),
    getFileSortBy(sort.key),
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
          columns={isPhone ? PHONE_FILE_COLUMNS : FILE_COLUMNS}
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
          details={
            <FileDetails
              file={open}
              action={
                open.signing === null && (
                  <Button component={AppLink} href="/tools/esignature">
                    Request signatures
                  </Button>
                )
              }
              history={
                open.signing && (
                  <Anchor component={AppLink} href="/tools/esignature" size="sm">
                    Signing history
                  </Anchor>
                )
              }
              onEdit={() => setDialog("edit")}
              onEnd={() => setDialog("end")}
              onDelete={() => setDialog("delete")}
              onConfirm={() => onChange(open.id, { confirmedBy: "You" })}
            />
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
          file={open}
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

// The app shows nothing yet about a request that is still out.
const FILES = ESTATE_FILES.filter(({ signing }) => signing === null || signing.status === "signed");
const SAMPLES = FILED_CONTRACTS.map(({ id }) => ({ id, files: ["PDF"] }));
