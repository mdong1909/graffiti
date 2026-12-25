import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { EstateWordmark } from "@graffiti/ui/EstateWordmark";
import { Box, Stack } from "@mantine/core";
import type { ReactNode } from "react";

import { useCurrentTeam } from "../../client/team/team-provider";
import { ActionItems } from "../files/action-items";
import { FileBrowser } from "../files/file-browser";
import { groupByNeed } from "../files/file-needs";
import type { CategoryRow, FileRow } from "../files/views";

import classes from "./home.module.css";

type HomeProps = {
  /** With the ones in the trash that the viewer can put back. */
  files: ReadonlyArray<FileRow>;
  categories: ReadonlyArray<CategoryRow>;
  /** A file or its request changed, so the page is out of date. */
  onChanged: () => Promise<void>;
  /** What happened across the estate. */
  children: ReactNode;
};

/** The wordmark, the files that need something from the viewer, then what happened. */
export const Home = ({ files, categories, onChanged, children }: HomeProps) => {
  const team = useCurrentTeam();
  const groups = groupByNeed(
    files.filter(({ deletedOn }) => deletedOn === null),
    {
      canSend: hasPermission(team.currentTeamRole, "esignature.send"),
      canManage: hasPermission(team.currentTeamRole, "files.manage"),
    },
  );

  return (
    <div className={classes.home}>
      <FileBrowser
        files={files}
        categories={categories}
        shown={groups.flatMap((group) => group.files)}
        onChanged={onChanged}
      >
        {({ renderTile, openFile }) => (
          <>
            <EstateWordmark />

            <Stack gap="var(--graffiti-section-gap)">
              {groups.length > 0 && (
                <ActionItems groups={groups} renderTile={renderTile} onOpenFile={openFile} />
              )}
              <Box component="section" aria-label="Activity" w="100%" maw={688} mx="auto">
                {children}
              </Box>
            </Stack>
          </>
        )}
      </FileBrowser>
    </div>
  );
};
