import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FileTiles } from "@graffiti/ui/files/FileTile";
import { Button, Group, Stack, Title } from "@mantine/core";
import { FolderIcon, MagnifyingGlassIcon, TagIcon, TrashIcon } from "@phosphor-icons/react";

import { useCurrentTeam } from "../../client/team/team-provider";
import { useSearchParams } from "../../client/url/use-search-params";
import { FileBrowser } from "./file-browser";
import { FileUploadButton } from "./file-upload";
import { matchesWords } from "./matches-words";
import { SEARCH_PARAM } from "./paths";
import type { CategoryRow, FileRow } from "./views";

type FilesListProps = {
  /** With the ones in the trash that the viewer can put back. */
  files: ReadonlyArray<FileRow>;
  categories: ReadonlyArray<CategoryRow>;
  /** A file or its request changed, so the list is out of date. */
  onChanged: () => Promise<void>;
};

/** Every file as a tile. With words in the address, only the files that match them. */
export const FilesList = ({ files, categories, onChanged }: FilesListProps) => {
  const team = useCurrentTeam();
  const canManage = hasPermission(team.currentTeamRole, "files.manage");
  const canUpload = hasPermission(team.currentTeamRole, "files.upload");

  const [searchParams, setSearchParams] = useSearchParams();
  const words = searchParams.get(SEARCH_PARAM)?.trim() ?? "";
  const isSearch = words !== "";

  const hasTrash = files.some(({ deletedOn }) => deletedOn !== null);
  const kept = files.filter(({ deletedOn }) => deletedOn === null);
  const shown = isSearch ? kept.filter((file) => matchesWords(file, words)) : kept;

  return (
    <FileBrowser files={files} categories={categories} shown={shown} onChanged={onChanged}>
      {({ renderTile, openTrash, openCategories }) => (
        <Stack gap="lg">
          <Group justify="space-between">
            <Title order={1}>
              {isSearch
                ? `${shown.length} ${shown.length === 1 ? "file" : "files"} for “${words}”`
                : "Files"}
            </Title>
            {isSearch ? (
              <Button
                variant="subtle"
                color="gray"
                size="compact-sm"
                onClick={() => void setSearchParams({})}
              >
                Clear search
              </Button>
            ) : (
              <Group gap="xs">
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
                {canManage && (
                  <Button
                    variant="subtle"
                    color="gray"
                    size="compact-sm"
                    leftSection={<TagIcon size={14} />}
                    onClick={openCategories}
                  >
                    Categories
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
              {getEmptyText(isSearch, canUpload)}
            </EmptyNote>
          )}
        </Stack>
      )}
    </FileBrowser>
  );
};

const getEmptyText = (isSearch: boolean, canUpload: boolean) => {
  if (isSearch) {
    return "Nothing matches. Try fewer words";
  }

  return canUpload ? "No files yet. Drop a PDF anywhere" : "No files yet";
};
