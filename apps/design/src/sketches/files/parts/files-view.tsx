import { FILE_ORDERS } from "@graffiti/shared/files/sort-files.ts";
import type { FileOrder } from "@graffiti/shared/files/sort-files.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { EstateWordmark } from "@graffiti/ui/EstateWordmark";
import { FileTile, FileTiles } from "@graffiti/ui/files/FileTile";
import { UploadByEmailButton } from "@graffiti/ui/files/UploadByEmailButton";
import { UploadFilesButton } from "@graffiti/ui/files/UploadFilesButton";
import { SortMenu } from "@graffiti/ui/SortMenu";
import { Box, Button, Group, Stack, Text, VisuallyHidden } from "@mantine/core";
import { FolderIcon, LockSimpleIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { FILES_EMAIL } from "../../../estate/settings/files-email";
import { EstateFeed } from "../../feed/parts/estate-feed";
import { getFileStatus } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { FileMenu } from "./file-actions";
import type { FileAction } from "./file-actions";
import { FileState, FileTags, getPicture } from "./file-tile";

export type Place = "home" | "files";

type FileSort = {
  order: FileOrder;
  onChange: (order: FileOrder) => void;
};

type FilesViewProps = {
  /** For the sort menu, on the page of every file. */
  sort?: FileSort;
  /** Home shows only what happened. */
  place: Place;
  /** The newest first, or only what the search found. */
  files: ReadonlyArray<EstateFile>;
  /** What was searched for, or empty for every file. */
  searched: string;
  /** `beside` are the files of the post it's opened from. */
  onOpen: (id: string, beside?: ReadonlyArray<string>) => void;
  onAction: (action: FileAction, files: ReadonlyArray<EstateFile>) => void;
  onUpload: (files: ReadonlyArray<File>) => void;
  onClearSearch: () => void;
};

/** Home: the wordmark, then what happened. Or every file, or the ones a search found. */
export const FilesView = ({
  sort,
  place,
  files,
  searched,
  onOpen,
  onAction,
  onUpload,
  onClearSearch,
}: FilesViewProps) => {
  const [isCleared, setIsCleared] = useState(false);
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
      status={(file.opensOn ?? getFileStatus(file)) && <FileState file={file} />}
      isStatusOnly={file.opensOn !== undefined}
      about={<FileTags file={file} />}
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
    <Group gap="xs" ml="auto" wrap="nowrap" flex="none">
      <UploadByEmailButton address={FILES_EMAIL} />
      <UploadFilesButton onUpload={onUpload} />
    </Group>
  );

  return (
    <TilesPage>
      {isHome && <EstateWordmark onSnapBack={() => setIsCleared(true)} />}

      <Stack gap="var(--graffiti-section-gap)">
        {isHome ? (
          <Box component="section" aria-label="Activity">
            <EstateFeed files={files} onOpenFile={onOpen} isCleared={isCleared} />
          </Box>
        ) : (
          <Stack gap="lg">
            <Group gap="xs" wrap={isSearch ? "wrap" : "nowrap"}>
              {isSearch ? (
                <Text component="h1" size="sm" c="dimmed">
                  {`${files.length} ${files.length === 1 ? "file" : "files"} for “${searched}”`}
                </Text>
              ) : (
                <>
                  <VisuallyHidden component="h1">Files</VisuallyHidden>
                  {sort && files.length > 0 && (
                    <SortMenu
                      value={sort.order}
                      options={FILE_ORDERS}
                      onChange={sort.onChange}
                      align="start"
                    />
                  )}
                </>
              )}

              {actions}
            </Group>
            {files.length > 0 ? (
              <FileTiles isRowOnPhone>{files.map((file) => renderTile(file))}</FileTiles>
            ) : (
              <EmptyNote icon={isSearch ? MagnifyingGlassIcon : FolderIcon} bordered>
                {isSearch
                  ? "Nothing matches. Try fewer words"
                  : "No files yet. Drop a PDF or photo anywhere"}
              </EmptyNote>
            )}
          </Stack>
        )}
      </Stack>
    </TilesPage>
  );
};
