import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import { DROP_ACCEPT, PDF_TYPE, removeFileExtension } from "@graffiti/shared/files/file-types.ts";
import { sortFiles } from "@graffiti/shared/files/sort-files.ts";
import type { FileOrder } from "@graffiti/shared/files/sort-files.ts";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { CornerNotice } from "@graffiti/ui/CornerNotice";
import { FileDetailsWaiting } from "@graffiti/ui/files/FileDetailsWaiting";
import { FileTagRow } from "@graffiti/ui/files/FileTagRow";
import type { FileTagChanges } from "@graffiti/ui/files/FileTagRow";
import { PageDropZone } from "@graffiti/ui/PageDropZone";
import { UploadNotice } from "@graffiti/ui/UploadNotice";
import { Button } from "@mantine/core";
import {
  DownloadSimpleIcon,
  ProhibitIcon,
  ScrollIcon,
  StorefrontIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { AppSigningActions } from "./app-signing";
import type { MenuItem } from "./app-signing";
import { CopiedFile } from "./copied-file";
import { addCategory, ESTATE_CATEGORIES } from "./estate-categories";
import { ESTATE_FILES, makeUpload, matchesFile, signAsYou } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { EstateShell } from "./estate-shell";
import type { FileAction } from "./file-actions";
import { FileDetails } from "./file-details";
import { FILED_CONTRACTS, TODAY } from "./filed-contracts";
import { FilesView } from "./files-view";
import type { Place } from "./files-view";
import { ReadingPanel } from "./reading-panel";
import { sendNowhere } from "./send-nowhere";
import { DeleteFileDialog, TrashDialog } from "./trash";
import { useDetails } from "./use-details";
import { usePdfText } from "./use-pdf-text";
import { VendorDialog } from "./vendor-dialog";

type EstateAppProps = {
  startsOn: Place;
  /** The file open in the panel at first. */
  startsAt?: string;
};

/** The whole app as the admin sees it, going between home, the files and what a search found, with a file open beside them. */
export const EstateApp = ({ startsOn, startsAt }: EstateAppProps) => {
  const [place, setPlace] = useState(startsOn);
  const pdfText = usePdfText(SAMPLES);

  const [all, setAll] = useState(ESTATE_FILES);
  const files = all
    .filter(({ deletedOn }) => deletedOn === "")
    .toSorted((a, b) => b.addedOn.localeCompare(a.addedOn));
  const trashed = all.filter(({ deletedOn }) => deletedOn !== "");

  const vendors = [...new Set(all.flatMap(({ vendor }) => vendor ?? []))].sort();

  const [prior, setPrior] = useState<EstateFile>();
  const [categories, setCategories] = useState(ESTATE_CATEGORIES);

  const [openId, setOpenId] = useState<string | null>(startsAt ?? null);
  const [beside, setBeside] = useState<ReadonlyArray<string>>([]);
  const [words, setWords] = useState("");
  /** The search whose results are shown, which is the address's `?q=` in the app. */
  const [searched, setSearched] = useState("");
  const [order, setOrder] = useState<FileOrder>("newest");
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const open = files.find(({ id }) => id === openId);
  const details = useDetails(open, place === "home");

  const find = (typed: string) =>
    files.filter((file) => matchesFile(file, pdfText.get(file.sample) ?? "", typed.trim()));

  const found = searched === "" ? sortFiles(files, order) : find(searched);
  const shown =
    place === "home"
      ? beside.filter((id) => files.some((file) => file.id === id))
      : found.map(({ id }) => id);
  const openIndex = openId === null ? -1 : shown.indexOf(openId);
  // Not behind a dialog, where the arrow keys would change which file it is about.
  const canStep = dialog === null && openIndex !== -1;
  const previous = canStep ? shown[openIndex - 1] : undefined;
  const next = canStep ? shown[openIndex + 1] : undefined;

  const onChange = (ids: ReadonlyArray<string>, changes: Partial<EstateFile>) =>
    setAll((every) =>
      every.map((each) => (ids.includes(each.id) ? { ...each, ...changes } : each)),
    );

  const createCategory = async (name: string) => {
    setCategories((every) => addCategory(every, name));
  };

  const namesOf = (ids: ReadonlyArray<string>) =>
    categories.filter(({ id }) => ids.includes(id)).map(({ name }) => name);

  const changeTags = (file: EstateFile, { add, remove, undoToken }: FileTagChanges) => {
    if (undoToken) {
      onChange([file.id], {
        categories: prior?.categories ?? [],
        unsureCategories: prior?.unsureCategories ?? [],
      });

      return;
    }

    const added = namesOf(add);
    const changed = new Set([...added, ...namesOf(remove)]);

    setPrior(file);
    onChange([file.id], {
      categories: [...file.categories.filter((name) => !changed.has(name)), ...added],
      unsureCategories: file.unsureCategories.filter((name) => !changed.has(name)),
    });
  };

  const uploads = useFileUploads({
    send: async (file, context) => {
      const copyOf = all.find(({ name }) => name === removeFileExtension(file.name));

      if (copyOf && !context.isCopyAllowed) {
        return { copyOf };
      }

      await sendNowhere(file, context);
      setAll((every) => [
        {
          ...makeUpload(crypto.randomUUID(), removeFileExtension(file.name)),
          photo: file.type === PDF_TYPE ? undefined : URL.createObjectURL(file),
        },
        ...every,
      ]);

      return null;
    },
  });

  const onUpload = (added: ReadonlyArray<File>) => {
    if (uploads.summary.stage === "sent") {
      uploads.clear();
    }

    void uploads.add(added);
  };

  const goTo = (next: Place) => {
    setPlace(next);
    setOpenId(null);
    setWords("");
    setSearched("");
  };

  const onSearch = (typed: string) => {
    setPlace("files");
    setOpenId(null);
    setWords(typed);
    setSearched(typed);
  };

  const onAction = (action: FileAction, acted: ReadonlyArray<EstateFile>) => {
    const ids = acted.map(({ id }) => id);

    switch (action) {
      case "sign":
        for (const { id, signing } of acted) {
          if (signing) {
            onChange([id], signAsYou(signing));
          }
        }

        break;
      case "request":
        onChange(ids, {
          signing: {
            status: "draft",
            signers: [],
          },
        });
        break;
      case "duplicate":
        setAll((every) => [
          ...acted.map(({ name, sample, photo }) => ({
            ...makeUpload(crypto.randomUUID(), `${name} (copy)`, sample),
            photo,
          })),
          ...every,
        ]);
        break;
      case "cancel":
      case "delete":
        setDialog({ kind: action, ids });
        break;
      // These leave the page or send something, which a sketch can't.
      case "continue":
      case "resend":
      case "links":
      case "download":
        break;
    }
  };

  const about = files.filter(({ id }) => dialog?.ids.includes(id));
  const [first] = about;
  const what = about.length === 1 && first ? first.name : `${about.length} contracts`;
  const onClose = () => setDialog(null);

  return (
    <EstateShell
      words={words}
      onWordsChange={(typed) => {
        setWords(typed);

        // An empty box means nothing is searched for, so its results go too.
        if (typed === "") {
          setSearched("");
        }
      }}
      find={find}
      onSearch={onSearch}
      place={place}
      onGoTo={goTo}
      onOpen={setOpenId}
    >
      <PageDropZone
        accept={DROP_ACCEPT}
        onFiles={onUpload}
        refusedLabel="Only PDFs and photos can be uploaded here"
      />
      {uploads.summary.stage !== "idle" && (
        <CornerNotice isOverDialogs>
          <UploadNotice
            uploads={uploads}
            place="in Files"
            renderCopy={({ id }) =>
              all
                .filter((file) => file.id === id)
                .map((file) => <CopiedFile key={id} file={file} onOpen={() => setOpenId(id)} />)
            }
            action={
              place !== "files" && (
                <Button size="compact-xs" variant="default" onClick={() => goTo("files")}>
                  Show files
                </Button>
              )
            }
          />
        </CornerNotice>
      )}

      <FilesView
        key={`${place} ${searched}`}
        sort={{ order, onChange: setOrder }}
        place={place}
        files={found}
        searched={searched}
        hasTrash={trashed.length > 0}
        onOpen={(id, others = []) => {
          setBeside(others);
          setOpenId(id);
        }}
        onAction={onAction}
        onUpload={onUpload}
        onOpenTrash={() => setDialog({ kind: "trash", ids: [] })}
        onClearSearch={() => {
          setWords("");
          setSearched("");
        }}
      />

      {open && (
        <ReadingPanel
          file={open}
          isBehindDialog={dialog !== null}
          actions={
            <AppSigningActions
              file={open}
              menu={getMenu(open, {
                onSetVendor: () => setDialog({ kind: "vendor", ids: [open.id] }),
                onCancel: () => setDialog({ kind: "cancel", ids: [open.id] }),
              })}
            />
          }
          tags={
            open.opensOn === undefined && (
              <FileTagRow
                key={open.id}
                current={open.categories}
                suggested={open.unsureCategories}
                categories={categories}
                edit={{
                  onCreate: createCategory,
                  onSave: async (changes) => changeTags(open, changes),
                }}
              />
            )
          }
          details={
            details.isIn ? (
              <FileDetails
                file={open}
                vendors={vendors}
                onChange={(changes) => onChange([open.id], changes)}
              />
            ) : (
              <FileDetailsWaiting hasFailed={details.hasFailed} onRetry={details.retry} />
            )
          }
          onPrevious={previous === undefined ? undefined : () => setOpenId(previous)}
          onNext={next === undefined ? undefined : () => setOpenId(next)}
          onClose={() => setOpenId(null)}
        />
      )}

      {first?.signing && dialog?.kind === "cancel" && (
        <ConfirmModal
          opened
          onClose={onClose}
          icon={ProhibitIcon}
          title="Cancel this request?"
          action="Cancel request"
          loadingLabel="Canceling…"
          onConfirm={async () => {
            for (const { id, signing } of about) {
              if (signing) {
                onChange([id], { signing: { ...signing, status: "cancelled" } });
              }
            }
          }}
        >
          Nobody can sign {what} any more, and everyone asked is told. The PDF stays here.
        </ConfirmModal>
      )}

      {first && dialog?.kind === "delete" && (
        <DeleteFileDialog
          files={about}
          onDelete={() => {
            onChange(dialog.ids, { deletedOn: TODAY, signing: null });
            setOpenId(null);
          }}
          onClose={onClose}
        />
      )}

      {first && dialog?.kind === "vendor" && (
        <VendorDialog
          fileName={first.name}
          vendors={vendors}
          onSave={(vendor) => onChange([first.id], { vendor: vendor || null })}
          onClose={onClose}
        />
      )}

      {dialog?.kind === "trash" && (
        <TrashDialog
          files={trashed}
          onRestore={(id) => onChange([id], { deletedOn: "" })}
          onClose={onClose}
        />
      )}
    </EstateShell>
  );
};

/** What isn't done in the details themselves, and what the app's own menu has while a file is out for signing. */
const getMenu = (
  { opensOn, signing, vendor }: EstateFile,
  { onSetVendor, onCancel }: { onSetVendor: () => void; onCancel: () => void },
): ReadonlyArray<MenuItem> => {
  // Nothing can be said about a bid until it opens.
  if (opensOn !== undefined) {
    return [];
  }

  return [
    // Once it's signed, that's the button beside the menu.
    ...(signing?.status === "signed" ? [] : [{ label: "Download", icon: DownloadSimpleIcon }]),
    ...(vendor === null
      ? [{ label: "Set vendor", icon: StorefrontIcon, onClick: onSetVendor }]
      : []),
    ...(signing?.status === "signed" ? [{ label: "Audit certificate", icon: ScrollIcon }] : []),
    ...(signing?.status === "sent"
      ? [{ label: "Cancel request", icon: XCircleIcon, onClick: onCancel }]
      : []),
  ];
};

const SAMPLES = FILED_CONTRACTS.map(({ id }) => ({ id, files: ["PDF"] }));

type Dialog = {
  kind: "cancel" | "delete" | "trash" | "vendor";
  /** The files it's about. */
  ids: ReadonlyArray<string>;
};
