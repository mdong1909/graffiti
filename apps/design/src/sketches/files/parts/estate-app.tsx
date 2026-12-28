import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import { DROP_ACCEPT, PDF_TYPE, removeFileExtension } from "@graffiti/shared/files/file-types.ts";
import { sortFiles } from "@graffiti/shared/files/sort-files.ts";
import type { FileOrder } from "@graffiti/shared/files/sort-files.ts";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { CornerNotice } from "@graffiti/ui/CornerNotice";
import type { CategoryDraft } from "@graffiti/ui/files/CategoryDialog";
import { FileCategoriesDialog } from "@graffiti/ui/files/FileCategoriesDialog";
import { FileDetailsWaiting } from "@graffiti/ui/files/FileDetailsWaiting";
import { InlineFileTags } from "@graffiti/ui/files/InlineFileTags";
import { PageDropZone } from "@graffiti/ui/PageDropZone";
import { UploadNotice } from "@graffiti/ui/UploadNotice";
import { Anchor, Button, Stack } from "@mantine/core";
import { ProhibitIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { AppSigning, AppSigningActions } from "./app-signing";
import { ESTATE_CATEGORIES } from "./estate-categories";
import { ESTATE_FILES, makeUpload, matchesFile, signAsYou } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { EstateShell } from "./estate-shell";
import type { FileAction } from "./file-actions";
import { FileActivity } from "./file-activity";
import { FileDetails } from "./file-details";
import { FILED_CONTRACTS, TODAY } from "./filed-contracts";
import { FilesView } from "./files-view";
import type { Place } from "./files-view";
import { ReadingPanel } from "./reading-panel";
import { sendNowhere } from "./send-nowhere";
import { DeleteFileDialog, TrashDialog } from "./trash";
import { useDetails } from "./use-details";
import { usePdfText } from "./use-pdf-text";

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

  const [prior, setPrior] = useState<EstateFile>();
  const [categories, setCategories] = useState(ESTATE_CATEGORIES);

  const [openId, setOpenId] = useState<string | null>(startsAt ?? null);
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
  const shown = place === "home" ? [] : found;
  const openIndex = shown.findIndex(({ id }) => id === openId);
  // Not behind a dialog, where the arrow keys would change which file it is about.
  const canStep = dialog === null && openIndex !== -1;
  const previous = canStep ? shown[openIndex - 1] : undefined;
  const next = canStep ? shown[openIndex + 1] : undefined;

  const onChange = (ids: ReadonlyArray<string>, changes: Partial<EstateFile>) =>
    setAll((every) =>
      every.map((each) => (ids.includes(each.id) ? { ...each, ...changes } : each)),
    );

  const createCategory = async (draft: CategoryDraft) => {
    setCategories((every) =>
      [...every, { id: crypto.randomUUID(), ...draft }].toSorted((a, b) =>
        a.name.localeCompare(b.name),
      ),
    );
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
            describeCopy={({ id, name }) => (
              <>
                Already in Files as{" "}
                <Anchor
                  component="button"
                  ta="left"
                  type="button"
                  inherit
                  underline="always"
                  onClick={() => setOpenId(id)}
                >
                  {name}
                </Anchor>
              </>
            )}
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
        onOpen={setOpenId}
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
          actions={<AppSigningActions file={open} />}
          details={
            details.isIn ? (
              <Stack gap="xl">
                <FileDetails
                  file={open}
                  tagEditor={
                    <InlineFileTags
                      key={open.id}
                      current={open.categories}
                      suggested={open.unsureCategories}
                      categories={categories}
                      onCreate={createCategory}
                      onSave={async ({ add, remove, undoToken }) => {
                        if (undoToken && prior?.id === open.id) {
                          onChange([open.id], {
                            categories: prior.categories,
                            unsureCategories: prior.unsureCategories,
                          });
                          return;
                        }
                        setPrior(open);
                        onChange([open.id], {
                          categories: categories
                            .filter(
                              (c) =>
                                add.includes(c.id) ||
                                (open.categories.includes(c.name) && !remove.includes(c.id)),
                            )
                            .map((c) => c.name),
                          unsureCategories: open.unsureCategories.filter(
                            (name) =>
                              !categories.some(
                                (c) =>
                                  c.name === name && (add.includes(c.id) || remove.includes(c.id)),
                              ),
                          ),
                        });
                      }}
                    />
                  }
                  onEditCategories={() => setDialog({ kind: "file-categories", ids: [open.id] })}
                />
                {open.signing && <AppSigning file={open} />}
                <FileActivity activity={open.activity} />
              </Stack>
            ) : (
              <FileDetailsWaiting hasFailed={details.hasFailed} onRetry={details.retry} />
            )
          }
          onPrevious={previous && (() => setOpenId(previous.id))}
          onNext={next && (() => setOpenId(next.id))}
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

      {first && dialog?.kind === "file-categories" && (
        <FileCategoriesDialog
          fileName={first.name}
          description={first.description}
          categories={categories}
          current={first.categories}
          unsure={first.unsureCategories}
          onSave={async ({ add, remove, description }) => {
            const kept = categories.filter(
              ({ id, name }) =>
                add.includes(id) || (first.categories.includes(name) && !remove.includes(id)),
            );

            onChange([first.id], {
              ...(description !== undefined && { description, hasAiDescription: false }),
              categories: kept.map(({ name }) => name),
              unsureCategories: first.unsureCategories.filter(
                (name) => !kept.some((k) => k.name === name),
              ),
            });
          }}
          onCreate={createCategory}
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

const SAMPLES = FILED_CONTRACTS.map(({ id }) => ({ id, files: ["PDF"] }));

type Dialog = {
  kind: "cancel" | "delete" | "file-categories" | "trash";
  /** The files it's about. */
  ids: ReadonlyArray<string>;
};
