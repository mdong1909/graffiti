import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FilePile, FilePiles } from "@graffiti/ui/files/FilePiles";
import { FileTile, FileTiles } from "@graffiti/ui/files/FileTile";
import { GraffitiLogo } from "@graffiti/ui/GraffitiLogo";
import { PageDropZone } from "@graffiti/ui/PageDropZone";
import { Section } from "@graffiti/ui/Section";
import { Button, Group, Stack, Title } from "@mantine/core";
import { FolderIcon, MagnifyingGlassIcon, TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { useCurrentTeam } from "../../client/team/team-provider";
import { useSearchParams } from "../../client/url/use-search-params";
import { EnvelopeCancelDialog } from "../esignature/documents/envelope-cancel-dialog";
import { EnvelopeDuplicateDialog } from "../esignature/documents/envelope-duplicate-dialog";
import { EnvelopeScreenRefreshProvider } from "../esignature/documents/envelope-screen-refresh";
import { EnvelopesBulkCancelDialog } from "../esignature/documents/envelopes-bulk-cancel-dialog";
import { envelopeRequest } from "../esignature/documents/views";
import { DeleteFilesDialog } from "./delete-files-dialog";
import { splitByNeed } from "./file-needs";
import type { FileNeed } from "./file-needs";
import { getFilePicture } from "./file-picture";
import { FileNeedAbout, FileTileAbout } from "./file-tile-about";
import { FileTileMenu } from "./file-tile-menu";
import { FailedUploads, FileUploadButton, useEstateFileUploads } from "./file-upload";
import { matchesWords } from "./matches-words";
import { OpenFile } from "./open-file";
import { OPEN_FILE_PARAM, SEARCH_PARAM } from "./paths";
import { PickedFiles } from "./picked-files";
import { TrashDialog } from "./trash-dialog";
import type { FileRow } from "./views";

import classes from "./files-home.module.css";

type FilesHomeProps = {
  /** With the ones in the trash that the viewer can put back. */
  files: ReadonlyArray<FileRow>;
  /** The areas of work a file can be given. */
  areas: ReadonlyArray<string>;
  /** Files were uploaded or a request changed, so the list is out of date. */
  onChanged: () => Promise<void>;
};

/**
 * The wordmark, what needs something from the viewer in piles, then every other file as a tile. With words in the
 * address, only the files that match them.
 */
export const FilesHome = ({ files: all, areas, onChanged }: FilesHomeProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();
  const viewer = {
    canSend: hasPermission(team.currentTeamRole, "esignature.send"),
    canManage: hasPermission(team.currentTeamRole, "files.manage"),
  };
  const canUpload = hasPermission(team.currentTeamRole, "files.upload");
  const uploads = useEstateFileUploads(() => void onChanged());

  const [searchParams, setSearchParams] = useSearchParams();
  const words = searchParams.get(SEARCH_PARAM)?.trim() ?? "";
  const isSearch = words !== "";

  const files = all.filter(({ deletedOn }) => deletedOn === null);
  const trashed = all.filter(({ deletedOn }) => deletedOn !== null);
  const { needs, others } = isSearch
    ? { needs: [], others: files.filter((file) => matchesWords(file, words)) }
    : splitByNeed(files, viewer);
  const shown = [...needs.flatMap((group) => group.files), ...others];

  const [openId, setOpenId] = useLinkedFileId();
  const [openNeed, setOpenNeed] = useState<FileNeed | null>(null);
  const [pickedIds, setPickedIds] = useState<ReadonlyArray<string>>([]);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const open = files.find(({ id }) => id === openId);
  const openIndex = shown.findIndex(({ id }) => id === openId);
  const previous = openIndex === -1 ? undefined : shown[openIndex - 1];
  const next = openIndex === -1 ? undefined : shown[openIndex + 1];

  const opened = needs.find(({ need, files: held }) => need === openNeed && held.length > 1);
  // A search hides some of the picked ones, and nothing may happen to a file that isn't shown.
  const picked = shown.filter(({ id }) => pickedIds.includes(id));
  const shownPickedIds = picked.map(({ id }) => id);

  const onCloseDialog = () => setDialog(null);
  const dialogFiles = files.filter(({ id }) => dialog?.ids.includes(id));
  const requestIds = dialogFiles.flatMap(({ envelopeId }) => envelopeId ?? []);
  const [first] = dialogFiles;

  // The panel keeps the requests it has shown, so one changed from out here is read again too.
  const refresh = async () => {
    await Promise.all([
      onChanged(),
      ...requestIds.map((id) => fate.request(envelopeRequest(id), { mode: "network-only" })),
    ]);
  };

  const renderTile = (file: FileRow, need?: FileNeed) => (
    <FileTile
      key={file.id}
      name={file.name}
      picture={getFilePicture(file)}
      about={need ? <FileNeedAbout file={file} need={need} /> : <FileTileAbout file={file} />}
      size={need ? "bare" : "short"}
      isSelected={pickedIds.includes(file.id)}
      isSelecting={picked.length > 0}
      onSelectedChange={(isPicked) =>
        setPickedIds((ids) => (isPicked ? [...ids, file.id] : ids.filter((id) => id !== file.id)))
      }
      onOpen={() => setOpenId(file.id)}
      menu={
        <FileTileMenu
          file={file}
          onDuplicate={() => setDialog({ kind: "duplicate", ids: [file.id] })}
          onCancel={() => setDialog({ kind: "cancel", ids: [file.id] })}
          onDelete={() => setDialog({ kind: "delete", ids: [file.id] })}
        />
      }
    />
  );

  return (
    <EnvelopeScreenRefreshProvider refresh={refresh}>
      <div className={classes.page}>
        {!isSearch && (
          <Title order={1} className={classes.wordmark}>
            <GraffitiLogo className={classes.logo} />
          </Title>
        )}

        <Stack gap="var(--graffiti-section-gap)">
          <FailedUploads uploads={uploads} />

          {needs.length > 0 && (
            <Stack component="section" aria-label="Waiting for you" gap="md">
              <FilePiles>
                {needs.map(({ need, files: held }) => {
                  const isPile = held.length > 1;

                  return (
                    <FilePile
                      key={need}
                      title={NEED_TITLES[need]}
                      about={isPile ? `${held.length} files` : held[0].name}
                      pictures={held.slice(0, 3).map(getFilePicture)}
                      isOpen={isPile ? opened?.need === need : undefined}
                      onClick={() => {
                        if (!isPile) {
                          setOpenId(held[0].id);

                          return;
                        }

                        setOpenNeed(openNeed === need ? null : need);
                      }}
                    />
                  );
                })}
              </FilePiles>
              {opened && (
                <FileTiles size="bare">
                  {opened.files.map((file) => renderTile(file, opened.need))}
                </FileTiles>
              )}
            </Stack>
          )}

          <Section
            id={isSearch ? "results" : undefined}
            title={
              isSearch
                ? `${others.length} ${others.length === 1 ? "file" : "files"} for “${words}”`
                : "Files"
            }
            action={
              isSearch ? (
                <Button
                  variant="subtle"
                  color="gray"
                  size="compact-sm"
                  onClick={() => void setSearchParams({})}
                >
                  Clear search
                </Button>
              ) : (
                <Group gap="xs">
                  {trashed.length > 0 && (
                    <Button
                      variant="subtle"
                      color="gray"
                      size="compact-sm"
                      leftSection={<TrashIcon size={14} />}
                      onClick={() => {
                        // A file just deleted would come back over the trash once it's restored.
                        setOpenId(null);
                        setDialog({ kind: "trash", ids: [] });
                      }}
                    >
                      Trash
                    </Button>
                  )}
                  {canUpload && <FileUploadButton uploads={uploads} />}
                </Group>
              )
            }
          >
            {others.length > 0 ? (
              <FileTiles>{others.map((file) => renderTile(file))}</FileTiles>
            ) : (
              <EmptyNote icon={isSearch ? MagnifyingGlassIcon : FolderIcon} bordered>
                {getEmptyText({ isSearch, hasFiles: files.length > 0, canUpload })}
              </EmptyNote>
            )}
          </Section>
        </Stack>

        {picked.length > 0 && (
          <PickedFiles
            files={picked}
            canSend={viewer.canSend}
            onCancel={() => setDialog({ kind: "cancel-picked", ids: shownPickedIds })}
            onDelete={() => setDialog({ kind: "delete", ids: shownPickedIds })}
            onClear={() => setPickedIds([])}
          />
        )}
      </div>

      {canUpload && (
        <PageDropZone
          accept="application/pdf"
          onFiles={(dropped) => void uploads.add(dropped)}
          refusedLabel="Only PDFs can be uploaded here"
        />
      )}

      {open && (
        <OpenFile
          file={open}
          areas={areas}
          vendors={[...new Set(files.flatMap(({ vendor }) => vendor ?? []))].toSorted()}
          isBehindDialog={dialog !== null}
          onChanged={onChanged}
          onPrevious={previous && (() => setOpenId(previous.id))}
          onNext={next && (() => setOpenId(next.id))}
          onClose={() => setOpenId(null)}
        />
      )}

      {first && dialog?.kind === "delete" && (
        <DeleteFilesDialog
          files={dialogFiles}
          onDeleted={() => setPickedIds((ids) => ids.filter((id) => !dialog.ids.includes(id)))}
          onClose={onCloseDialog}
        />
      )}
      {first?.envelopeId && dialog?.kind === "duplicate" && (
        <EnvelopeDuplicateDialog envelopeId={first.envelopeId} open onOpenChange={onCloseDialog} />
      )}
      {first?.envelopeId && dialog?.kind === "cancel" && (
        <EnvelopeCancelDialog
          id={first.envelopeId}
          title={first.name}
          open
          onOpenChange={onCloseDialog}
        />
      )}
      {dialog?.kind === "cancel-picked" && (
        <EnvelopesBulkCancelDialog
          envelopeIds={requestIds}
          open
          onOpenChange={onCloseDialog}
          onSuccess={() => setPickedIds([])}
        />
      )}
      {dialog?.kind === "trash" && <TrashDialog files={trashed} onClose={onCloseDialog} />}
    </EnvelopeScreenRefreshProvider>
  );
};

type Dialog = {
  kind: "delete" | "duplicate" | "cancel" | "cancel-picked" | "trash";
  /** The files it's about. */
  ids: ReadonlyArray<string>;
};

const NEED_TITLES: Record<FileNeed, string> = {
  sign: "To sign",
  refused: "Refused",
  replace: "Signer left",
  ending: "Ending soon",
  draft: "Drafts",
};

const getEmptyText = ({
  isSearch,
  hasFiles,
  canUpload,
}: {
  isSearch: boolean;
  hasFiles: boolean;
  canUpload: boolean;
}) => {
  if (isSearch) {
    return "Nothing matches. Try fewer words";
  }

  if (hasFiles) {
    return "Every file is above";
  }

  return canUpload ? "No files yet. Drop a PDF anywhere" : "No files yet";
};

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
