import { whenIdle } from "@graffiti/client/long-list/idle.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { FileTile } from "@graffiti/ui/files/FileTile";
import { useTimeout } from "@mantine/hooks";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useFateClient } from "react-fate";

import { useLinkedId } from "../../client/url/use-linked-id";
import { EnvelopeCancelDialog } from "../esignature/documents/envelope-cancel-dialog";
import { EnvelopeDuplicateDialog } from "../esignature/documents/envelope-duplicate-dialog";
import { EnvelopeScreenRefreshProvider } from "../esignature/documents/envelope-screen-refresh";
import { envelopeRequest } from "../esignature/documents/views";
import { preparePdf } from "../esignature/viewer/pdf-bytes";
import { preparePdfViewer } from "../esignature/viewer/pdf-viewer-lazy";
import { DeleteFilesDialog } from "./delete-files-dialog";
import { formatCategories } from "./file-categories";
import { getFilePicture } from "./file-picture";
import { isBeingSigned } from "./file-status";
import { FileTileAbout } from "./file-tile-about";
import { FileTileMenu } from "./file-tile-menu";
import { useFilesUploaded } from "./file-upload";
import { OpenFile } from "./open-file";
import { formatPdfPath, OPEN_FILE_PARAM } from "./paths";
import { TrashDialog } from "./trash-dialog";
import type { CategoryRow, FileRow } from "./views";

type FileBrowserProps = {
  /** With the ones in the trash that the viewer can put back. */
  files: ReadonlyArray<FileRow>;
  categories: ReadonlyArray<CategoryRow>;
  /** The ones the page shows, in its order, for going from one to the next. */
  shown: ReadonlyArray<FileRow>;
  /** A file was uploaded, or one or its request changed, so the page is out of date. */
  onChanged: () => Promise<void>;
  children: (browser: Browser) => ReactNode;
};

type Browser = {
  renderTile: (file: FileRow) => ReactNode;
  openFile: (id: string) => void;
  openTrash: () => void;
};

/** A page that shows files: their tiles, what can be done to one, and the panel with the one that's open. */
export const FileBrowser = ({
  files: all,
  categories,
  shown,
  onChanged,
  children,
}: FileBrowserProps) => {
  const fate = useFateClient();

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

  const [openId, setOpenId] = useLinkedId(OPEN_FILE_PARAM, ["action"]);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const open = files.find(({ id }) => id === openId);
  const openIndex = shown.findIndex(({ id }) => id === openId);
  const previous = openIndex === -1 ? undefined : shown[openIndex - 1];
  const next = openIndex === -1 ? undefined : shown[openIndex + 1];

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

  const renderTile = (file: FileRow) => (
    <FileTile
      key={file.id}
      name={file.name}
      picture={getFilePicture(file)}
      about={<FileTileAbout file={file} />}
      category={formatCategories(file)}
      // One being signed shows signing's own copy instead.
      onAboutToOpen={
        isBeingSigned(file) || file.isPhoto
          ? undefined
          : () => preparePdf(formatPdfPath(file.pdfId))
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

  const openTrash = () => {
    // A file just deleted would come back over the trash once it's restored.
    setOpenId(null);
    setDialog({ kind: "trash", ids: [] });
  };

  return (
    <EnvelopeScreenRefreshProvider refresh={refresh}>
      <TilesPage>{children({ renderTile, openFile: setOpenId, openTrash })}</TilesPage>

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
        <DeleteFilesDialog files={dialogFiles} onChanged={onChanged} onClose={onCloseDialog} />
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
      {dialog?.kind === "trash" && <TrashDialog files={trashed} onClose={onCloseDialog} />}
    </EnvelopeScreenRefreshProvider>
  );
};

/** Long enough for the AI to have picked the categories of most uploads. */
const CATEGORIZED_AFTER_MS = 8000;

type Dialog = {
  kind: "delete" | "duplicate" | "cancel" | "trash";
  /** The files it's about. */
  ids: ReadonlyArray<string>;
};
