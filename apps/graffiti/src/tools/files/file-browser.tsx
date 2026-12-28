import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { FileTile } from "@graffiti/ui/files/FileTile";
import { TileTags } from "@graffiti/ui/files/TileTags";
import { LockSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { useFateClient } from "react-fate";

import { useLinkedId } from "../../client/url/use-linked-id";
import { EnvelopeCancelDialog } from "../esignature/documents/envelope-cancel-dialog";
import { EnvelopeDuplicateDialog } from "../esignature/documents/envelope-duplicate-dialog";
import { EnvelopeScreenRefreshProvider } from "../esignature/documents/envelope-screen-refresh";
import { envelopeRequest } from "../esignature/documents/views";
import { usePdfViewerWhenIdle } from "../esignature/viewer/use-pdf-viewer-when-idle";
import { DeleteFilesDialog } from "./delete-files-dialog";
import { FileTileMenu } from "./file-tile-menu";
import { FileTileStatus, hasTileStatus } from "./file-tile-status";
import { useFilesUploaded } from "./file-upload";
import { OpenFile } from "./open-file";
import { OPEN_FILE_PARAM } from "./paths";
import { getFilePreparation } from "./prepare-file";
import { getTilePicture } from "./tile-picture";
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

  useFilesUploaded({
    onUploaded: () => void onChanged(),
    onCategorized: () => void onChanged(),
  });
  usePdfViewerWhenIdle(all.length > 0);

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

  const colors = new Map(categories.map(({ name, color }) => [name, color]));
  const getNamedTag = (name: string) => ({ name, color: colors.get(name) });

  const renderTile = (file: FileRow) => (
    <FileTile
      key={file.id}
      name={file.name}
      picture={getTilePicture(file)}
      preview={
        file.lockedUntil !== null && (
          <LockSimpleIcon size={24} color="var(--mantine-color-dimmed)" />
        )
      }
      status={hasTileStatus(file) && <FileTileStatus file={file} />}
      isStatusOnly={file.lockedUntil !== null}
      about={
        <TileTags
          tags={file.categories.map(getNamedTag)}
          suggested={file.unsureCategories.map(getNamedTag)}
        />
      }
      onAboutToOpen={getFilePreparation(file)}
      onOpen={() => setOpenId(file.id)}
      menu={
        // Until it opens there is nothing to do with a bid.
        file.lockedUntil === null && (
          <FileTileMenu
            file={file}
            onDuplicate={() => setDialog({ kind: "duplicate", ids: [file.id] })}
            onCancel={() => setDialog({ kind: "cancel", ids: [file.id] })}
            onDelete={() => setDialog({ kind: "delete", ids: [file.id] })}
          />
        )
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
          details={open}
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

type Dialog = {
  kind: "delete" | "duplicate" | "cancel" | "trash";
  /** The files it's about. */
  ids: ReadonlyArray<string>;
};
