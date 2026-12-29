import { UPLOAD_ACCEPT } from "@graffiti/shared/files/file-types.ts";
import { ActionIcon, FileButton, Menu, TextInput } from "@mantine/core";
import {
  PlusIcon,
  MagnifyingGlassIcon,
  PaperclipIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { ComponentProps, ReactNode } from "react";

import { Dialog } from "../Dialog.tsx";
import { EmptyNote } from "../EmptyNote.tsx";
import { FormSection } from "../FormSection.tsx";
import { ListRow } from "../ListRow.tsx";
import { RowList } from "../RowList.tsx";
import { IssueLinkMark } from "./IssueLinks.tsx";
import type { IssueLinkKind } from "./IssueLinks.tsx";
import { SharedNote } from "./SharedNote.tsx";

/** Puts files on an issue. Without `onLink` there is only uploading, so it goes straight to the file picker. */
export const IssueAttachmentMenu = ({
  onLink,
  onUpload,
  disabled,
  uploadDisabled,
}: {
  /** Picks one the estate has already. */
  onLink?: (() => void) | undefined;
  onUpload: (files: File[]) => void;
  disabled?: boolean;
  uploadDisabled?: boolean;
}) => (
  <FileButton multiple accept={UPLOAD_ACCEPT} onChange={onUpload}>
    {({ onClick }) =>
      onLink ? (
        <Menu position="top-start">
          <Menu.Target>
            <AttachButton disabled={disabled} />
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item
              leftSection={<UploadSimpleIcon size={14} />}
              disabled={uploadDisabled}
              onClick={onClick}
            >
              Upload new
            </Menu.Item>
            <Menu.Item leftSection={<PlusIcon size={14} />} onClick={onLink}>
              Add existing
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      ) : (
        <AttachButton disabled={disabled || uploadDisabled} onClick={onClick} />
      )
    }
  </FileButton>
);

const AttachButton = (props: ComponentProps<"button">) => (
  <ActionIcon size={36} variant="subtle" color="gray" aria-label="Attach" {...props}>
    <PaperclipIcon size={18} />
  </ActionIcon>
);

type IssueLinkDialogProps = {
  /** The vendors whose people will see what is added. */
  sharedWith?: ReadonlyArray<string> | undefined;
  onClose: () => void;
  /** `IssueLinkChoices`, or what stands in for them while they load. */
  children: ReactNode;
};

/** Where a tender, a contract or another file is put on an issue. */
export const IssueLinkDialog = ({ sharedWith = [], onClose, children }: IssueLinkDialogProps) => (
  <Dialog
    opened
    onClose={onClose}
    icon={PlusIcon}
    title="Add to this issue"
    description="A contract closes the issue once everyone has signed."
  >
    {sharedWith.length > 0 && (
      <FormSection>
        <SharedNote names={sharedWith} />
      </FormSection>
    )}
    {children}
  </Dialog>
);

export type LinkChoice = {
  id: string;
  kind: IssueLinkKind;
  name: string;
  about: string;
};

type IssueLinkChoicesProps = {
  /** What can be added, in the order to list it. */
  choices: ReadonlyArray<LinkChoice>;
  onPick: (choice: LinkChoice) => void;
};

/** Finds something by its name, and adds it with one press. */
export const IssueLinkChoices = ({ choices, onPick }: IssueLinkChoicesProps) => {
  const [words, setWords] = useState("");
  const found = choices.filter(({ name }) => hasWords(name, words));

  return (
    <>
      <FormSection>
        <TextInput
          aria-label="Search tenders and files"
          placeholder="Search tenders and files"
          leftSection={<MagnifyingGlassIcon size={16} />}
          autoFocus
          value={words}
          onChange={(event) => setWords(event.currentTarget.value)}
        />
      </FormSection>
      {found.length > 0 ? (
        <RowList aria-label="Tenders and files">
          {found.slice(0, MAX_SHOWN).map((choice) => (
            <ListRow
              key={`${choice.kind}-${choice.id}`}
              mark={<IssueLinkMark kind={choice.kind} />}
              title={choice.name}
              summary={choice.about}
              onClick={() => onPick(choice)}
            />
          ))}
        </RowList>
      ) : (
        <EmptyNote>
          {words.trim() === "" ? "There’s nothing left to add" : "Nothing has that name"}
        </EmptyNote>
      )}
    </>
  );
};

/** Past this, a few more letters find it sooner than scrolling. */
const MAX_SHOWN = 30;

const hasWords = (name: string, words: string) =>
  words
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((word) => name.toLowerCase().includes(word));
