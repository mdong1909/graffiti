import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FileTiles } from "@graffiti/ui/files/FileTile";
import { FilterButtons } from "@graffiti/ui/FilterButtons";
import { Button, Group, Stack, Text, VisuallyHidden } from "@mantine/core";
import { FolderIcon, MagnifyingGlassIcon, TagIcon, TrashIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";

import { useCurrentTeam } from "../../client/team/team-provider";
import { useSearchParams } from "../../client/url/use-search-params";
import { FileBrowser } from "./file-browser";
import { filterByCategories, getCategoryOptions } from "./file-categories";
import { FileUploadButton } from "./file-upload";
import { matchesWords } from "./matches-words";
import { CATEGORY_PARAM, SEARCH_PARAM } from "./paths";
import type { CategoryRow, FileRow } from "./views";

type FilesListProps = {
  /** With the ones in the trash that the viewer can put back. */
  files: ReadonlyArray<FileRow>;
  categories: ReadonlyArray<CategoryRow>;
  /** A file or its request changed, so the list is out of date. */
  onChanged: () => Promise<void>;
};

/** Every file as a tile, or the ones in any of the picked categories. With words in the address, only the files that match them. */
export const FilesList = ({ files, categories, onChanged }: FilesListProps) => {
  const team = useCurrentTeam();
  const canUpload = hasPermission(team.access, "files.upload");

  const [searchParams, setSearchParams] = useSearchParams();
  const words = searchParams.get(SEARCH_PARAM)?.trim() ?? "";
  const isSearch = words !== "";

  const hasTrash = files.some(({ deletedOn }) => deletedOn !== null);
  const kept = files.filter(({ deletedOn }) => deletedOn === null);
  const found = isSearch ? kept.filter((file) => matchesWords(file, words)) : kept;

  const linkedIds = searchParams.get(CATEGORY_PARAM)?.split(",") ?? [];
  // The address only changes once its page has loaded, and the next pick can come before that. Not `useOptimistic`:
  // its transition would wait for the visit, which waits for a render that the transition holds back.
  const [unsavedIds, setUnsavedIds] = useState<ReadonlyArray<string> | null>(null);
  const lastChange = useRef<ReadonlyArray<string> | null>(null);
  const pickedIds = unsavedIds ?? linkedIds;
  const picked = categories.filter(({ id }) => pickedIds.includes(id));
  const shown = filterByCategories(found, picked);

  const setParam = async (name: string, value: string | undefined) =>
    await setSearchParams(
      (params) => {
        params.delete(name);

        if (value !== undefined) {
          params.set(name, value);
        }

        return params;
      },
      { preserveScroll: true },
    );

  const onCategoriesChange = async (ids: ReadonlyArray<string>) => {
    lastChange.current = ids;
    setUnsavedIds(ids);

    try {
      await setParam(CATEGORY_PARAM, ids.length > 0 ? ids.join(",") : undefined);
    } finally {
      if (lastChange.current === ids) {
        setUnsavedIds(null);
      }
    }
  };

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
              <VisuallyHidden component="h1">Files</VisuallyHidden>
            )}
            <FilterButtons
              filters={[
                {
                  label: "Category",
                  icon: TagIcon,
                  options: getCategoryOptions(categories, found),
                  value: picked.map(({ id }) => id),
                  onChange: (ids) => void onCategoriesChange(ids),
                  isMultiple: true,
                },
              ]}
            />
            {isSearch ? (
              <Button
                variant="subtle"
                color="gray"
                size="compact-sm"
                ml="auto"
                onClick={() => void setParam(SEARCH_PARAM, undefined)}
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
            <FileTiles>{shown.map((file) => renderTile(file))}</FileTiles>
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
    return isSearch ? "Nothing matches in these categories" : "No files in these categories";
  }

  if (isSearch) {
    return "Nothing matches. Try fewer words";
  }

  return canUpload ? "No files yet. Drop a PDF anywhere" : "No files yet";
};
