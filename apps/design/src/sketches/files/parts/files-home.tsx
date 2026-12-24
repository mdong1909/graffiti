import { EmptyNote } from "@graffiti/ui/EmptyNote";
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
import type { ReactNode } from "react";

import { ActionItems } from "./action-items";
import type { ActionItemsLayout } from "./action-items";
import { ACTION_KINDS, getActionKind } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { FILE_ACTIONS, getFileActions } from "./file-actions";
import type { FileAction } from "./file-actions";
import { FileTile, FileTiles } from "./file-tile";
import type { TileSize } from "./file-tile";
import { TrashButton } from "./trash";

import classes from "./files-home.module.css";

type FilesHomeProps = {
  /** How the files that need something from you are grouped, over the others. */
  layout: ActionItemsLayout;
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
  layout,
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
  const { actionItems, others } = splitFiles(files, isSearch);

  const renderTile = (file: EstateFile, size: TileSize, about?: ReactNode) => (
    <FileTile
      key={file.id}
      file={file}
      size={size}
      about={about}
      isSelected={selectedIds.includes(file.id)}
      isSelecting={selected.length > 0}
      onSelectedChange={(isSelected) =>
        setSelectedIds((ids) =>
          isSelected ? [...ids, file.id] : ids.filter((id) => id !== file.id),
        )
      }
      onOpen={() => onOpen(file.id)}
      onAction={(action) => onAction(action, [file])}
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
        {actionItems.length > 0 && (
          <ActionItems
            layout={layout}
            files={actionItems}
            renderTile={(file, about) => renderTile(file, "bare", about)}
            onOpen={onOpen}
            onAction={(action, file) => onAction(action, [file])}
          />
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
            <FileTiles>{others.map((file) => renderTile(file, "short"))}</FileTiles>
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

/** A search shows what it found as one list, so it has no action items. */
const splitFiles = (files: ReadonlyArray<EstateFile>, isSearch: boolean) => ({
  actionItems: isSearch
    ? []
    : ACTION_KINDS.flatMap((kind) => files.filter((file) => getActionKind(file) === kind)),
  others: isSearch ? files : files.filter((file) => getActionKind(file) === null),
});

/** The files in the order their tiles are in, for going from one to the next. */
export const sortAsShown = (files: ReadonlyArray<EstateFile>, isSearch: boolean) => {
  const { actionItems, others } = splitFiles(files, isSearch);

  return [...actionItems, ...others];
};
