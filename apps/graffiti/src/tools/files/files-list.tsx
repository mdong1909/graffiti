import { usePhone } from "@graffiti/client/phone.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { sortRows } from "@graffiti/shared/table/rows.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { PageDropZone } from "@graffiti/ui/PageDropZone";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { useTablePages } from "@graffiti/ui/tables/useTablePages";
import { Box, CloseButton, Group, Stack, TextInput, Title } from "@mantine/core";
import { FolderIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { useCurrentTeam } from "../../client/team/team-provider";
import { EditFileDialog } from "./edit-file-dialog";
import { EndContractDialog } from "./end-contract-dialog";
import { COLUMNS, getSortBy, PHONE_COLUMNS } from "./file-columns";
import { FilePanel } from "./file-panel";
import { FailedUploads, FileUploadButton, useEstateFileUploads } from "./file-upload";
import { matchesWords } from "./matches-words";
import type { FileRow } from "./views";

type FilesListProps = {
  files: ReadonlyArray<FileRow>;
  /** The areas of work a file can be given. */
  areas: ReadonlyArray<string>;
  /** Files were uploaded, so the list is out of date. */
  onUploaded: () => void;
};

/** Every file of the estate, to upload, search and sort. A row opens its PDF beside the table. */
export const FilesList = ({ files, areas, onUploaded }: FilesListProps) => {
  const isPhone = usePhone() === true;

  const team = useCurrentTeam();
  const canUpload = hasPermission(team.currentTeamRole, "files.upload");
  const uploads = useEstateFileUploads(onUploaded);

  const [words, setWords] = useState("");
  const [sort, setSort] = useState<TableSort>({ key: "addedOn", isDescending: true });
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"edit" | "end" | null>(null);

  const found = sortRows(
    files.filter((file) => matchesWords(file, words)),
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

  return (
    <Box maw={1280} mx="auto" px={{ base: "md", sm: "xl" }}>
      <Stack gap="lg">
        <Group justify="space-between">
          <Title order={1}>Files</Title>
          {canUpload && <FileUploadButton uploads={uploads} />}
        </Group>

        <FailedUploads uploads={uploads} />

        <TextInput
          aria-label="Search files"
          placeholder="Search files"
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
              {files.length === 0 && <EmptyNote icon={FolderIcon}>No files yet</EmptyNote>}
              {files.length > 0 && found.length === 0 && (
                <EmptyNote icon={MagnifyingGlassIcon}>Nothing matches “{words.trim()}”</EmptyNote>
              )}
              <TablePages {...pages} />
            </>
          }
        />
      </Stack>

      {canUpload && (
        <PageDropZone
          accept="application/pdf"
          onFiles={(dropped) => void uploads.add(dropped)}
          refusedLabel="Only PDFs can be uploaded here"
        />
      )}

      {open && (
        <FilePanel
          file={open}
          isBehindDialog={dialog !== null}
          onEdit={() => setDialog("edit")}
          onEnd={() => setDialog("end")}
          onPrevious={previous && (() => setOpenId(previous.id))}
          onNext={next && (() => setOpenId(next.id))}
          onClose={() => setOpenId(null)}
        />
      )}

      {open && dialog === "edit" && (
        <EditFileDialog
          file={open}
          areas={areas}
          vendors={[...new Set(files.flatMap(({ vendor }) => vendor ?? []))].toSorted()}
          onClose={() => setDialog(null)}
        />
      )}

      {open && dialog === "end" && (
        <EndContractDialog file={open} onClose={() => setDialog(null)} />
      )}
    </Box>
  );
};
