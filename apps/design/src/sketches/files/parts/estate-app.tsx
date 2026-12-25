import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { CornerNotice } from "@graffiti/ui/CornerNotice";
import { CategoriesDialog } from "@graffiti/ui/files/CategoriesDialog";
import type { CategoryDraft } from "@graffiti/ui/files/CategoryDialog";
import { FileCategoriesDialog } from "@graffiti/ui/files/FileCategoriesDialog";
import { PageDropZone } from "@graffiti/ui/PageDropZone";
import { UploadNotice } from "@graffiti/ui/UploadNotice";
import { Button, Stack } from "@mantine/core";
import { FlagCheckeredIcon, ProhibitIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { AppSigning, AppSigningActions } from "./app-signing";
import { ESTATE_CATEGORIES } from "./estate-categories";
import { ESTATE_FILES, makeUpload, matchesFile, signAsYou } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { EstateShell } from "./estate-shell";
import type { FileAction } from "./file-actions";
import { FileDetails } from "./file-details";
import { FILED_CONTRACTS, TODAY } from "./filed-contracts";
import { FilesView, getShownFiles } from "./files-view";
import type { Place } from "./files-view";
import { ReadingPanel } from "./reading-panel";
import { sendNowhere } from "./send-nowhere";
import { DeleteFileDialog, TrashDialog } from "./trash";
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

  const [categories, setCategories] = useState(ESTATE_CATEGORIES);

  const [openId, setOpenId] = useState<string | null>(startsAt ?? null);
  const [words, setWords] = useState("");
  /** The search whose results are shown, which is the address's `?q=` in the app. */
  const [searched, setSearched] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const open = files.find(({ id }) => id === openId);

  const find = (typed: string) =>
    files.filter((file) => matchesFile(file, pdfText.get(file.sample) ?? "", typed.trim()));

  const shown = getShownFiles(searched === "" ? files : find(searched), place);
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

  const updateCategory = async (id: string, draft: CategoryDraft) => {
    const before = categories.find((category) => category.id === id)?.name;

    setCategories((every) => every.map((each) => (each.id === id ? { id, ...draft } : each)));
    setAll((every) =>
      every.map((file) => ({
        ...file,
        categories: file.categories.map((name) => (name === before ? draft.name : name)),
        unsureCategories: file.unsureCategories.map((name) =>
          name === before ? draft.name : name,
        ),
      })),
    );
  };

  const uploads = useFileUploads({
    send: async (file, context) => {
      await sendNowhere(file, context);
      setAll((every) => [
        makeUpload(crypto.randomUUID(), file.name.replace(/\.pdf$/i, "")),
        ...every,
      ]);
    },
  });

  const onUpload = (picked: ReadonlyArray<File>) => {
    if (uploads.summary.stage === "sent") {
      uploads.clear();
    }

    void uploads.add(picked);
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
          ...acted.map(({ name, sample }) =>
            makeUpload(crypto.randomUUID(), `${name} (copy)`, sample),
          ),
          ...every,
        ]);
        break;
      case "end":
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
        accept="application/pdf"
        onFiles={onUpload}
        refusedLabel="Only PDFs can be uploaded here"
      />
      {uploads.summary.stage !== "idle" && (
        <CornerNotice isOverDialogs>
          <UploadNotice
            uploads={uploads}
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
        place={place}
        files={shown}
        searched={searched}
        hasTrash={trashed.length > 0}
        onOpen={setOpenId}
        onAction={onAction}
        onUpload={onUpload}
        onOpenCategories={() => setDialog({ kind: "categories", ids: [] })}
        onOpenTrash={() => setDialog({ kind: "trash", ids: [] })}
        onClearSearch={() => goTo("files")}
      />

      {open && (
        <ReadingPanel
          file={open}
          isBehindDialog={dialog !== null}
          actions={<AppSigningActions file={open} />}
          details={
            <Stack gap="xl">
              <FileDetails
                file={open}
                onEditCategories={() => setDialog({ kind: "file-categories", ids: [open.id] })}
                onEnd={() => onAction("end", [open])}
              />
              {open.signing && <AppSigning file={open} />}
            </Stack>
          }
          onPrevious={previous && (() => setOpenId(previous.id))}
          onNext={next && (() => setOpenId(next.id))}
          onClose={() => setOpenId(null)}
        />
      )}

      {first && dialog?.kind === "end" && (
        <ConfirmModal
          opened
          onClose={onClose}
          icon={FlagCheckeredIcon}
          title="Mark this contract ended?"
          action="Mark ended"
          onConfirm={async () => onChange([first.id], { endedBy: "You" })}
        >
          {first.name} moves to Ended from today. Its file stays here.
        </ConfirmModal>
      )}

      {first?.signing && dialog?.kind === "cancel" && (
        <ConfirmModal
          opened
          onClose={onClose}
          icon={ProhibitIcon}
          title="Cancel this request?"
          action="Cancel request"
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
          categories={categories}
          current={first.categories}
          unsure={first.unsureCategories}
          onSave={async ({ add, remove }) => {
            const kept = categories.filter(
              ({ id, name }) =>
                add.includes(id) || (first.categories.includes(name) && !remove.includes(id)),
            );

            onChange([first.id], {
              categories: kept.map(({ name }) => name),
              unsureCategories: [],
            });
          }}
          onCreate={createCategory}
          onClose={onClose}
        />
      )}

      {dialog?.kind === "categories" && (
        <CategoriesDialog
          categories={categories}
          onCreate={createCategory}
          onUpdate={updateCategory}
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
  kind: "end" | "cancel" | "delete" | "file-categories" | "categories" | "trash";
  /** The files it's about. */
  ids: ReadonlyArray<string>;
};
