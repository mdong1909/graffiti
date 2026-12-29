import { hasSomePermission, UPLOAD_FILES } from "@graffiti/shared/constants/permissions.ts";
import { FILE_ORDERS, sortFiles } from "@graffiti/shared/files/sort-files.ts";
import { requestedTags, selectTags } from "@graffiti/shared/tags/vocabulary.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FileTiles } from "@graffiti/ui/files/FileTile";
import { SortMenu } from "@graffiti/ui/SortMenu";
import { Button, Group, Stack, Text, VisuallyHidden } from "@mantine/core";
import { FolderIcon, MagnifyingGlassIcon, TrashIcon } from "@phosphor-icons/react";

import { useCurrentTeam } from "../../client/team/team-provider";
import { usePickedParam } from "../../client/url/use-picked-param";
import { useSearchParams } from "../../client/url/use-search-params";
import { useSortParam } from "../../client/url/use-sort-param";
import { FileBrowser } from "./file-browser";
import { filterByCategories } from "./file-categories";
import { FileUploadButton } from "./file-upload";
import { matchesWords } from "./matches-words";
import { CATEGORY_PARAM, SEARCH_PARAM } from "./paths";
import { rankFiles } from "./rank-files";
import { useFilesFoundInside } from "./use-files-found-inside";
import type { CategoryRow, FileRow } from "./views";

type FilesListProps = {
  /** With the ones in the trash that the viewer can put back. */
  files: ReadonlyArray<FileRow>;
  categories: ReadonlyArray<CategoryRow>;
  /** A file or its request changed, so the list is out of date. */
  onChanged: () => Promise<void>;
};

/** Every file as a tile, in the picked order, or the ones in any of the picked categories. With words in the address, only the files that match them, the best match first. */
export const FilesList = ({ files, categories, onChanged }: FilesListProps) => {
  const team = useCurrentTeam();
  const canUpload = hasSomePermission(team.access, UPLOAD_FILES);

  const [searchParams, setSearchParams] = useSearchParams();
  const words = searchParams.get(SEARCH_PARAM)?.trim() ?? "";
  const isSearch = words !== "";

  const hasTrash = files.some(({ deletedOn }) => deletedOn !== null);
  const [order, setOrder] = useSortParam(FILE_ORDERS, "newest");
  const kept = files.filter(({ deletedOn }) => deletedOn === null);
  const keys = requestedTags(words);
  const matches = selectTags(categories, keys);
  const insideIds = new Set(useFilesFoundInside(keys.length ? "" : words, kept));
  const vocabulary = new Map(categories.map((tag) => [tag.name, tag]));
  const found = keys.length
    ? rankFiles(
        kept.filter((file) => matches(file.categories)),
        words,
      )
    : isSearch
      ? rankFiles(
          kept.filter(
            (file) =>
              insideIds.has(file.id) ||
              matchesWords(
                { ...file, tags: file.categories.map((name) => vocabulary.get(name) ?? { name }) },
                words,
              ),
          ),
          words,
        )
      : sortFiles(kept, order);

  const [pickedIds] = usePickedParam(CATEGORY_PARAM);
  const picked = categories.filter(({ id }) => pickedIds.includes(id));
  const shown = filterByCategories(found, picked);

  const clearSearch = async () =>
    await setSearchParams(
      (params) => {
        params.delete(SEARCH_PARAM);
        params.delete(CATEGORY_PARAM);

        return params;
      },
      { preserveScroll: true },
    );

  return (
    <FileBrowser files={files} categories={categories} shown={shown} onChanged={onChanged}>
      {({ renderTile, openTrash }) => (
        <Stack gap="lg">
          <Group gap="xs">
            {isSearch ? (
              <Text component="h1" size="sm" c="dimmed">
                {`${shown.length} ${shown.length === 1 ? "file" : "files"} for “${words}”`}
              </Text>
            ) : (
              <>
                <VisuallyHidden component="h1">Files</VisuallyHidden>
                {kept.length > 0 && (
                  <SortMenu value={order} options={FILE_ORDERS} onChange={setOrder} align="start" />
                )}
              </>
            )}

            {isSearch || picked.length ? (
              <Button
                variant="subtle"
                color="gray"
                size="compact-sm"
                ml="auto"
                onClick={() => void clearSearch()}
              >
                Clear search
              </Button>
            ) : (
              <Group gap="xs" ml="auto">
                {hasTrash && (
                  <Button
                    variant="subtle"
                    color="gray"
                    size="compact-sm"
                    leftSection={<TrashIcon size={14} />}
                    onClick={openTrash}
                  >
                    Trash
                  </Button>
                )}
                {canUpload && <FileUploadButton />}
              </Group>
            )}
          </Group>

          {shown.length > 0 ? (
            <FileTiles isRowOnPhone>{shown.map((file) => renderTile(file))}</FileTiles>
          ) : (
            <EmptyNote icon={isSearch ? MagnifyingGlassIcon : FolderIcon} bordered>
              {getEmptyText({ isSearch, isFiltered: picked.length > 0, canUpload })}
            </EmptyNote>
          )}
        </Stack>
      )}
    </FileBrowser>
  );
};

type EmptyTextOptions = {
  isSearch: boolean;
  isFiltered: boolean;
  canUpload: boolean;
};

const getEmptyText = ({ isSearch, isFiltered, canUpload }: EmptyTextOptions) => {
  if (isFiltered) {
    return isSearch ? "Nothing matches with these tags" : "No files with these tags";
  }

  if (isSearch) {
    return "Nothing matches. Try fewer words";
  }

  return canUpload ? "No files yet. Drop a PDF or photo anywhere" : "No files yet";
};
