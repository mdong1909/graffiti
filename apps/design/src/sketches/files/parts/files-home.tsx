import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FilePile, FilePiles } from "@graffiti/ui/files/FilePiles";
import { FileTile, FileTiles } from "@graffiti/ui/files/FileTile";
import { GraffitiLogo } from "@graffiti/ui/GraffitiLogo";
import { Section } from "@graffiti/ui/Section";
import {
  ActionIcon,
  Button,
  CloseButton,
  FileButton,
  Group,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { FolderIcon, MagnifyingGlassIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { ACTION_KINDS, getActionKind } from "./estate-files";
import type { ActionKind, EstateFile } from "./estate-files";
import { FILE_ACTIONS, FileMenu, getFileActions } from "./file-actions";
import type { FileAction } from "./file-actions";
import { FileState, getPicture, NeedState } from "./file-tile";
import { TrashButton } from "./trash";

import classes from "./files-home.module.css";

type FilesHomeProps = {
  /** The newest first, or only what the search found. */
  files: ReadonlyArray<EstateFile>;
  /** What was searched for, or empty at home. */
  searched: string;
  hasTrash: boolean;
  onOpen: (id: string) => void;
  onAction: (action: FileAction, files: ReadonlyArray<EstateFile>) => void;
  onUpload: (files: ReadonlyArray<File>) => void;
  onOpenTrash: () => void;
  onClearSearch: () => void;
};

/** The wordmark, what needs something from you, then every other file. After a search, only the tiles it found. */
export const FilesHome = ({
  files,
  searched,
  hasTrash,
  onOpen,
  onAction,
  onUpload,
  onOpenTrash,
  onClearSearch,
}: FilesHomeProps) => {
  const [selectedIds, setSelectedIds] = useState<ReadonlyArray<string>>([]);
  const selected = files.filter(({ id }) => selectedIds.includes(id));

  const isSearch = searched !== "";
  const { groups, others } = splitFiles(files, isSearch);
  const [openKind, setOpenKind] = useState<ActionKind | null>(null);
  const opened = groups.find(({ kind, files: held }) => kind === openKind && held.length > 1);

  const renderTile = (file: EstateFile, kind?: ActionKind) => (
    <FileTile
      key={file.id}
      name={file.name}
      picture={getPicture(file, kind ? 0.5 : 1)}
      about={kind ? <NeedState file={file} kind={kind} /> : <FileState file={file} />}
      size={kind ? "bare" : "short"}
      isSelected={selectedIds.includes(file.id)}
      isSelecting={selected.length > 0}
      onSelectedChange={(isSelected) =>
        setSelectedIds((ids) =>
          isSelected ? [...ids, file.id] : ids.filter((id) => id !== file.id),
        )
      }
      onOpen={() => onOpen(file.id)}
      menu={<FileMenu file={file} size="sm" onAction={(action) => onAction(action, [file])} />}
    />
  );

  const actions = isSearch ? (
    <Button variant="subtle" color="gray" size="compact-sm" onClick={onClearSearch}>
      Clear search
    </Button>
  ) : (
    <Group gap="xs">
      {hasTrash && <TrashButton isCompact onClick={onOpenTrash} />}
      <FileButton multiple accept="application/pdf" onChange={onUpload}>
        {(props) => (
          <>
            <Button
              {...props}
              visibleFrom="xs"
              size="compact-sm"
              leftSection={<UploadSimpleIcon size={14} />}
            >
              Upload
            </Button>
            <ActionIcon
              {...props}
              hiddenFrom="xs"
              size="lg"
              variant="filled"
              color="var(--mantine-primary-color-filled)"
              aria-label="Upload"
            >
              <UploadSimpleIcon size={18} />
            </ActionIcon>
          </>
        )}
      </FileButton>
    </Group>
  );

  return (
    <div className={classes.page}>
      {!isSearch && (
        <Title order={1} className={classes.wordmark}>
          <GraffitiLogo className={classes.logo} />
        </Title>
      )}

      <Stack gap="var(--graffiti-section-gap)">
        {groups.length > 0 && (
          <Stack component="section" aria-label="Waiting for you" gap="md">
            <FilePiles>
              {groups.map(({ kind, files: held }) => {
                const isPile = held.length > 1;

                return (
                  <FilePile
                    key={kind}
                    title={KIND_TITLES[kind]}
                    about={isPile ? `${held.length} files` : (held[0]?.name ?? "")}
                    pictures={held.slice(0, 3).map((file) => getPicture(file))}
                    isOpen={isPile ? opened?.kind === kind : undefined}
                    onClick={() => {
                      if (!isPile && held[0]) {
                        onOpen(held[0].id);

                        return;
                      }

                      setOpenKind(openKind === kind ? null : kind);
                    }}
                  />
                );
              })}
            </FilePiles>
            {opened && (
              <FileTiles size="bare">
                {opened.files.map((file) => renderTile(file, opened.kind))}
              </FileTiles>
            )}
          </Stack>
        )}

        <Section
          id={isSearch ? "results" : undefined}
          title={
            isSearch
              ? `${files.length} ${files.length === 1 ? "file" : "files"} for “${searched}”`
              : "Files"
          }
          action={actions}
        >
          {others.length > 0 ? (
            <FileTiles>{others.map((file) => renderTile(file))}</FileTiles>
          ) : (
            <EmptyNote icon={isSearch ? MagnifyingGlassIcon : FolderIcon} bordered>
              {getEmptyText(isSearch, files.length > 0)}
            </EmptyNote>
          )}
        </Section>
      </Stack>

      {selected.length > 0 && (
        <div className={classes.selection} role="group" aria-label="Actions for the picked files">
          <CloseButton size="sm" aria-label="Clear selection" onClick={() => setSelectedIds([])} />
          <Text size="sm" fw={500} aria-live="polite" className={classes.count}>
            {selected.length} selected
          </Text>
          {BULK_ACTIONS.map((action) => {
            const { label, icon: ActionGlyph } = FILE_ACTIONS[action];

            return (
              <Button
                key={action}
                size="compact-sm"
                variant="default"
                leftSection={<ActionGlyph size={14} />}
                disabled={!selected.every((file) => getFileActions(file).includes(action))}
                onClick={() => onAction(action, selected)}
              >
                {action === "cancel" ? "Cancel" : label}
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const BULK_ACTIONS = ["download", "cancel", "delete"] as const;

const getEmptyText = (isSearch: boolean, hasActionItems: boolean) => {
  if (isSearch) {
    return "Nothing matches. Try fewer words";
  }

  return hasActionItems ? "Every file is above" : "No files yet. Drop a PDF anywhere";
};

const KIND_TITLES: Record<ActionKind, string> = {
  sign: "To sign",
  refused: "Refused",
  replace: "Signer left",
  ending: "Ending soon",
  draft: "Drafts",
};

/** A search shows what it found as one list, so it has no piles. */
const splitFiles = (files: ReadonlyArray<EstateFile>, isSearch: boolean) => ({
  groups: isSearch
    ? []
    : ACTION_KINDS.flatMap((kind) => {
        const held = files.filter((file) => getActionKind(file) === kind);

        return held.length > 0 ? [{ kind, files: held }] : [];
      }),
  others: isSearch ? files : files.filter((file) => getActionKind(file) === null),
});

/** The files in the order they show, for going from one to the next. */
export const sortAsShown = (files: ReadonlyArray<EstateFile>, isSearch: boolean) => {
  const { groups, others } = splitFiles(files, isSearch);

  return [...groups.flatMap((group) => group.files), ...others];
};
