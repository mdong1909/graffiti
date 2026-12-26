import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { EstateWordmark } from "@graffiti/ui/EstateWordmark";
import type { Category } from "@graffiti/ui/files/CategoryDialog";
import { FileTile, FileTiles } from "@graffiti/ui/files/FileTile";
import { UploadFilesButton } from "@graffiti/ui/files/UploadFilesButton";
import { FilterButtons } from "@graffiti/ui/FilterButtons";
import { Box, Button, Group, Stack, Text, VisuallyHidden } from "@mantine/core";
import { FolderIcon, LockSimpleIcon, MagnifyingGlassIcon, TagIcon } from "@phosphor-icons/react";

import { EstateFeed } from "../../feed/parts/estate-feed";
import type { EstateFile } from "./estate-files";
import { FileMenu } from "./file-actions";
import type { FileAction } from "./file-actions";
import { FileState, getPicture } from "./file-tile";
import { TrashButton } from "./trash";

export type Place = "home" | "files";

type FilesViewProps = {
  /** Home shows only what happened. */
  place: Place;
  /** The newest first, or only what the search found, in every category. */
  files: ReadonlyArray<EstateFile>;
  categories: ReadonlyArray<Category>;
  /** The ones whose files are shown, or none for all. */
  picked: ReadonlyArray<Category>;
  onPickedChange: (ids: ReadonlyArray<string>) => void;
  /** What was searched for, or empty for every file. */
  searched: string;
  hasTrash: boolean;
  onOpen: (id: string) => void;
  onAction: (action: FileAction, files: ReadonlyArray<EstateFile>) => void;
  onUpload: (files: ReadonlyArray<File>) => void;
  onOpenTrash: () => void;
  onClearSearch: () => void;
};

/** Home: the wordmark, then what happened. Or every file, or the ones a search found. */
export const FilesView = ({
  place,
  files: found,
  categories,
  picked,
  onPickedChange,
  searched,
  hasTrash,
  onOpen,
  onAction,
  onUpload,
  onOpenTrash,
  onClearSearch,
}: FilesViewProps) => {
  const files = place === "home" ? found : filterByCategories(found, picked);

  const isSearch = searched !== "";
  const isHome = place === "home";

  const renderTile = (file: EstateFile) => (
    <FileTile
      key={file.id}
      name={file.name}
      picture={getPicture(file, 1)}
      preview={
        file.opensOn !== undefined && (
          <LockSimpleIcon size={24} color="var(--mantine-color-dimmed)" />
        )
      }
      about={<FileState file={file} />}
      category={formatCategories(file)}
      onOpen={() => onOpen(file.id)}
      menu={
        file.opensOn === undefined && (
          <FileMenu file={file} size="sm" onAction={(action) => onAction(action, [file])} />
        )
      }
    />
  );

  const actions = isSearch ? (
    <Button variant="subtle" color="gray" size="compact-sm" ml="auto" onClick={onClearSearch}>
      Clear search
    </Button>
  ) : (
    <Group gap="xs" ml="auto">
      {hasTrash && <TrashButton isCompact onClick={onOpenTrash} />}
      <UploadFilesButton onUpload={onUpload} />
    </Group>
  );

  return (
    <TilesPage>
      {isHome && <EstateWordmark />}

      <Stack gap="var(--graffiti-section-gap)">
        {isHome ? (
          <Box component="section" aria-label="Activity">
            <EstateFeed files={files} onOpenFile={onOpen} />
          </Box>
        ) : (
          <Stack gap="lg">
            <Group gap="xs">
              {isSearch ? (
                <Text component="h1" size="sm" c="dimmed">
                  {`${files.length} ${files.length === 1 ? "file" : "files"} for “${searched}”`}
                </Text>
              ) : (
                <VisuallyHidden component="h1">Files</VisuallyHidden>
              )}
              <FilterButtons
                filters={[
                  {
                    label: "Category",
                    icon: TagIcon,
                    options: categories.map((each) => ({
                      value: each.id,
                      label: each.name,
                      count: filterByCategories(found, [each]).length,
                    })),
                    value: picked.map(({ id }) => id),
                    onChange: onPickedChange,
                    isMultiple: true,
                  },
                ]}
              />
              {actions}
            </Group>
            {files.length > 0 ? (
              <FileTiles>{files.map((file) => renderTile(file))}</FileTiles>
            ) : (
              <EmptyNote icon={isSearch ? MagnifyingGlassIcon : FolderIcon} bordered>
                {getEmptyText(isSearch, picked.length > 0)}
              </EmptyNote>
            )}
          </Stack>
        )}
      </Stack>
    </TilesPage>
  );
};

/** The files a place shows, in its order, for going from one to the next. */
export const getShownFiles = (
  files: ReadonlyArray<EstateFile>,
  place: Place,
  picked: ReadonlyArray<Category>,
) => (place === "home" ? [] : filterByCategories(files, picked));

const filterByCategories = (files: ReadonlyArray<EstateFile>, picked: ReadonlyArray<Category>) =>
  picked.length > 0
    ? files.filter((file) => picked.some(({ name }) => file.categories.includes(name)))
    : files;

const formatCategories = ({ categories, unsureCategories }: EstateFile) => {
  const names = [...categories, ...unsureCategories.map((name) => `${name}?`)];

  return names.length > 0 ? names.join(", ") : "No category";
};

const getEmptyText = (isSearch: boolean, isFiltered: boolean) => {
  if (isFiltered) {
    return isSearch ? "Nothing matches in these categories" : "No files in these categories";
  }

  return isSearch
    ? "Nothing matches. Try fewer words"
    : "No files yet. Drop a PDF or photo anywhere";
};
