import { usePhone } from "@graffiti/client/phone.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { sortRows } from "@graffiti/shared/table/rows.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { PageDropZone } from "@graffiti/ui/PageDropZone";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { useTablePages } from "@graffiti/ui/tables/useTablePages";
import { Box, Button, CloseButton, Group, Stack, TextInput, Title } from "@mantine/core";
import { FolderIcon, MagnifyingGlassIcon, TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { useCurrentTeam } from "../../client/team/team-provider";
import { useSearchParams } from "../../client/url/use-search-params";
import { EarlierRequests } from "../esignature/documents/earlier-requests";
import {
  FileSigning,
  FileSigningActions,
  FileSigningProvider,
} from "../esignature/documents/file-signing";
import { FileSigningPdf } from "../esignature/documents/file-signing-pdf";
import { RequestSignaturesButton } from "../esignature/documents/request-signatures-button";
import { DeleteFileDialog } from "./delete-file-dialog";
import { EditFileDialog } from "./edit-file-dialog";
import { EndContractDialog } from "./end-contract-dialog";
import { COLUMNS, getSortBy, PHONE_COLUMNS } from "./file-columns";
import { FilePanel } from "./file-panel";
import { FailedUploads, FileUploadButton, useEstateFileUploads } from "./file-upload";
import { matchesWords } from "./matches-words";
import { OPEN_FILE_PARAM } from "./paths";
import { TrashDialog } from "./trash-dialog";
import type { FileRow } from "./views";

type FilesListProps = {
  /** With the ones in the trash that the viewer can put back. */
  files: ReadonlyArray<FileRow>;
  /** The areas of work a file can be given. */
  areas: ReadonlyArray<string>;
  /** Files were uploaded or a request changed, so the list is out of date. */
  onChanged: () => Promise<void>;
};

/** Every file of the estate, to upload, search and sort. A row opens its PDF beside the table. */
export const FilesList = ({ files: all, areas, onChanged }: FilesListProps) => {
  const isPhone = usePhone() === true;

  const team = useCurrentTeam();
  const canSend = hasPermission(team.currentTeamRole, "esignature.send");
  const canUpload = hasPermission(team.currentTeamRole, "files.upload");
  const uploads = useEstateFileUploads(() => void onChanged());

  const files = all.filter(({ deletedOn }) => deletedOn === null);
  const trashed = all.filter(({ deletedOn }) => deletedOn !== null);

  const [words, setWords] = useState("");
  const [sort, setSort] = useState<TableSort>({ key: "addedOn", isDescending: true });
  const [openId, setOpenId] = useLinkedFileId();
  const [searchParams] = useSearchParams();
  // Sent without emails, so the signing links under Details are what comes next.
  const hasLinksToCopy = searchParams.get("action") === "copy-links";
  const [dialog, setDialog] = useState<"edit" | "end" | "delete" | null>(null);
  const [isTrashOpen, setIsTrashOpen] = useState(false);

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

  // A file just deleted is still the one that was open, and would come back over the trash once it's restored.
  const onOpenTrash = () => {
    setOpenId(null);
    setIsTrashOpen(true);
  };

  return (
    <Box maw={1280} mx="auto" px={{ base: "md", sm: "xl" }}>
      <Stack gap="lg">
        <Group justify="space-between">
          <Title order={1}>Files</Title>
          <Group gap="sm">
            {trashed.length > 0 && (
              <Button
                variant="subtle"
                color="gray"
                leftSection={<TrashIcon size={16} />}
                onClick={onOpenTrash}
              >
                Trash
              </Button>
            )}
            {canUpload && <FileUploadButton uploads={uploads} />}
          </Group>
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
        <FileSigningProvider envelopeId={open.envelopeId} onChanged={onChanged}>
          <FilePanel
            file={open}
            isBehindDialog={dialog !== null}
            startsOn={hasLinksToCopy ? "details" : "pdf"}
            pdf={
              open.envelopeId && isBeingSigned(open) ? (
                <FileSigningPdf pdfId={open.pdfId} envelopeId={open.envelopeId} />
              ) : undefined
            }
            actions={
              <>
                {canSend && canRequestSignatures(open) && (
                  <RequestSignaturesButton fileId={open.id} />
                )}
                {open.envelopeId && <FileSigningActions envelopeId={open.envelopeId} />}
              </>
            }
            signing={
              open.envelopeId && (
                <>
                  <FileSigning envelopeId={open.envelopeId} />
                  {open.earlierEnvelopeIds.length > 0 && (
                    <EarlierRequests envelopeIds={open.earlierEnvelopeIds} />
                  )}
                </>
              )
            }
            onEdit={() => setDialog("edit")}
            onEnd={() => setDialog("end")}
            onDelete={() => setDialog("delete")}
            onPrevious={previous && (() => setOpenId(previous.id))}
            onNext={next && (() => setOpenId(next.id))}
            onClose={() => setOpenId(null)}
          />
        </FileSigningProvider>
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

      {open && dialog === "delete" && (
        <DeleteFileDialog file={open} onClose={() => setDialog(null)} />
      )}

      {isTrashOpen && <TrashDialog files={trashed} onClose={() => setIsTrashOpen(false)} />}
    </Box>
  );
};

/** It isn't signed, and its last request, if there was one, was refused or cancelled. */
const canRequestSignatures = ({ signedOn, envelopeStatus }: FileRow) =>
  signedOn === null &&
  (envelopeStatus === null || envelopeStatus === "REJECTED" || envelopeStatus === "CANCELLED");

/** Its last request is a draft or out for signing, so its fields are still to be filled in. */
const isBeingSigned = ({ envelopeStatus }: FileRow) =>
  envelopeStatus === "DRAFT" || envelopeStatus === "PENDING";

/** The file that's open: the one the address names, until another is opened or it's closed. */
const useLinkedFileId = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedId = searchParams.get(OPEN_FILE_PARAM);
  const [openId, setOpenId] = useState(linkedId);
  const [followedId, setFollowedId] = useState(linkedId);

  if (linkedId !== followedId) {
    setFollowedId(linkedId);

    if (linkedId !== null) {
      setOpenId(linkedId);
    }
  }

  const open = (id: string | null) => {
    setOpenId(id);

    // Dropped from the address, so searching for the same file opens it again.
    if (linkedId !== null) {
      void setSearchParams({}, { replace: true, preserveScroll: true });
    }
  };

  return [openId, open] as const;
};
