import { whenIdle } from "@graffiti/client/long-list/idle.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { FileTile } from "@graffiti/ui/files/FileTile";
import { useTimeout } from "@mantine/hooks";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useFateClient } from "react-fate";

import { useCurrentTeam } from "../../client/team/team-provider";
import { useSearchParams } from "../../client/url/use-search-params";
import { EnvelopeCancelDialog } from "../esignature/documents/envelope-cancel-dialog";
import { EnvelopeDuplicateDialog } from "../esignature/documents/envelope-duplicate-dialog";
import { EnvelopeScreenRefreshProvider } from "../esignature/documents/envelope-screen-refresh";
import { EnvelopesBulkCancelDialog } from "../esignature/documents/envelopes-bulk-cancel-dialog";
import { envelopeRequest } from "../esignature/documents/views";
import { preparePdf } from "../esignature/viewer/pdf-bytes";
import { preparePdfViewer } from "../esignature/viewer/pdf-viewer-lazy";
import { DeleteFilesDialog } from "./delete-files-dialog";
import { formatCategories } from "./file-categories";
import type { FileNeed } from "./file-needs";
import { getFilePicture } from "./file-picture";
import { isBeingSigned } from "./file-status";
import { FileNeedAbout, FileTileAbout } from "./file-tile-about";
import { FileTileMenu } from "./file-tile-menu";
import { useFilesUploaded } from "./file-upload";
import { OpenFile } from "./open-file";
import { formatPdfPath, OPEN_FILE_PARAM } from "./paths";
import { PickedFiles } from "./picked-files";
import { TrashDialog } from "./trash-dialog";
import type { CategoryRow, FileRow } from "./views";

import classes from "./file-browser.module.css";

type FileBrowserProps = {
  /** With the ones in the trash that the viewer can put back. */
  files: ReadonlyArray<FileRow>;
  categories: ReadonlyArray<CategoryRow>;
  /** The ones the page shows, in its order, for going from one to the next and picking several. */
  shown: ReadonlyArray<FileRow>;
  /** Tiles have a box, and what's picked can be changed together. */
  canPick?: boolean;
  /** A file was uploaded, or one or its request changed, so the page is out of date. */
  onChanged: () => Promise<void>;
  children: (browser: Browser) => ReactNode;
};

type Browser = {
  /** A file's tile. With what it needs, it says that and is drawn as in an open pile. */
  renderTile: (file: FileRow, need?: FileNeed) => ReactNode;
  openFile: (id: string) => void;
  openTrash: () => void;
};

/** A page that shows files: their tiles, what can be done to one or several, and the panel with the one that's open. */
export const FileBrowser = ({
  files: all,
  categories,
  shown,
  canPick = false,
  onChanged,
  children,
}: FileBrowserProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();
  const canSend = hasPermission(team.access, "esignature.send");

  const { start: refreshLater } = useTimeout(() => void onChanged(), CATEGORIZED_AFTER_MS);

  useFilesUploaded(() => {
    void onChanged();
    refreshLater();
  });

  const hasFiles = all.length > 0;

  useEffect(
    () =>
      hasFiles
        ? whenIdle(() => {
            // Opening a file loads it again, and says when that fails.
            preparePdfViewer().catch(() => {});
          })
        : undefined,
    [hasFiles],
  );

  const files = all.filter(({ deletedOn }) => deletedOn === null);
  const trashed = all.filter(({ deletedOn }) => deletedOn !== null);

  const [openId, setOpenId] = useLinkedFileId();
  const [pickedIds, setPickedIds] = useState<ReadonlyArray<string>>([]);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const open = files.find(({ id }) => id === openId);
  const openIndex = shown.findIndex(({ id }) => id === openId);
  const previous = openIndex === -1 ? undefined : shown[openIndex - 1];
  const next = openIndex === -1 ? undefined : shown[openIndex + 1];

  // A picked file can leave the page when it changes, and nothing may happen to one that isn't shown.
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
      category={need ? undefined : formatCategories(file)}
      size={need ? "bare" : "short"}
      selection={
        canPick
          ? {
              isSelected: pickedIds.includes(file.id),
              isSelecting: picked.length > 0,
              onChange: (isPicked) =>
                setPickedIds((ids) =>
                  isPicked ? [...ids, file.id] : ids.filter((id) => id !== file.id),
                ),
            }
          : undefined
      }
      // One being signed shows signing's own copy instead.
      onAboutToOpen={isBeingSigned(file) ? undefined : () => preparePdf(formatPdfPath(file.pdfId))}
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

  const openTrash = () => {
    // A file just deleted would come back over the trash once it's restored.
    setOpenId(null);
    setDialog({ kind: "trash", ids: [] });
  };

  return (
    <EnvelopeScreenRefreshProvider refresh={refresh}>
      <div className={classes.page}>
        {children({ renderTile, openFile: setOpenId, openTrash })}

        {picked.length > 0 && (
          <PickedFiles
            files={picked}
            canSend={canSend}
            onCancel={() => setDialog({ kind: "cancel-picked", ids: shownPickedIds })}
            onDelete={() => setDialog({ kind: "delete", ids: shownPickedIds })}
            onClear={() => setPickedIds([])}
          />
        )}
      </div>

      {open && (
        <OpenFile
          file={open}
          categories={categories}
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
          onChanged={onChanged}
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

/** Long enough for the AI to have picked the categories of most uploads. */
const CATEGORIZED_AFTER_MS = 8000;

type Dialog = {
  kind: "delete" | "duplicate" | "cancel" | "cancel-picked" | "trash";
  /** The files it's about. */
  ids: ReadonlyArray<string>;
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
      void setSearchParams(
        (params) => {
          params.delete(OPEN_FILE_PARAM);
          params.delete("action");

          return params;
        },
        { replace: true, preserveScroll: true },
      );
    }
  };

  return [openId, open] as const;
};
