import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FileTiles } from "@graffiti/ui/files/FileTile";
import { PageDropZone } from "@graffiti/ui/PageDropZone";
import { Button, Group, Stack, Title } from "@mantine/core";
import { FolderIcon, MagnifyingGlassIcon, TrashIcon } from "@phosphor-icons/react";

import { useCurrentTeam } from "../../client/team/team-provider";
import { useSearchParams } from "../../client/url/use-search-params";
import { FileBrowser } from "./file-browser";
import { FailedUploads, FileUploadButton, useEstateFileUploads } from "./file-upload";
import { matchesWords } from "./matches-words";
import { SEARCH_PARAM } from "./paths";
import type { FileRow } from "./views";

type FilesListProps = {
  /** With the ones in the trash that the viewer can put back. */
  files: ReadonlyArray<FileRow>;
  /** The areas of work a file can be given. */
  areas: ReadonlyArray<string>;
  /** Files were uploaded or a request changed, so the list is out of date. */
  onChanged: () => Promise<void>;
};

/** Every file as a tile. With words in the address, only the files that match them. */
export const FilesList = ({ files, areas, onChanged }: FilesListProps) => {
  const team = useCurrentTeam();
  const canUpload = hasPermission(team.currentTeamRole, "files.upload");
  const uploads = useEstateFileUploads(() => void onChanged());

  const [searchParams, setSearchParams] = useSearchParams();
  const words = searchParams.get(SEARCH_PARAM)?.trim() ?? "";
  const isSearch = words !== "";

  const hasTrash = files.some(({ deletedOn }) => deletedOn !== null);
  const kept = files.filter(({ deletedOn }) => deletedOn === null);
  const shown = isSearch ? kept.filter((file) => matchesWords(file, words)) : kept;

  return (
    <>
      <FileBrowser files={files} shown={shown} areas={areas} onChanged={onChanged}>
        {({ renderTile, openTrash }) => (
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
                  {canUpload && <FileUploadButton uploads={uploads} />}
                </Group>
              )}
            </Group>

            <FailedUploads uploads={uploads} />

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

      {canUpload && (
        <PageDropZone
          accept="application/pdf"
          onFiles={(dropped) => void uploads.add(dropped)}
          refusedLabel="Only PDFs can be uploaded here"
        />
      )}
    </>
  );
};

const getEmptyText = (isSearch: boolean, canUpload: boolean) => {
  if (isSearch) {
    return "Nothing matches. Try fewer words";
  }

  return canUpload ? "No files yet. Drop a PDF anywhere" : "No files yet";
};
