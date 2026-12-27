import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { ReactNode } from "react";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "~/client/fate/app-fate-page";
import { EstateSettingsPage } from "~/client/settings/settings-page";
import { notifyTeamDataChanged, useRefetchOnTeamDataChange } from "~/client/team/team-data-changed";
import { TeamEmailRow } from "~/client/team/team-email-row";
import { useCurrentTeam } from "~/client/team/team-provider";
import { TeamSettingsEditor } from "~/client/team/team-settings-editor";
import { useTeamSettings } from "~/client/team/use-team-settings";
import {
  TeamMemberListView,
  TeamMemberView,
  teamWithMembersRequest,
  TeamWithMembersView,
} from "~/client/team/views";
import { EstateCategories } from "~/tools/files/estate-categories";
import { MapSettings } from "~/tools/map/map-settings";

import type { Props } from "./index.server";

export default function EstateSettings({
  estateId,
  canManageEstate,
  canManageCategories,
  teamEmail,
  emailVerification,
  ...page
}: Props) {
  return (
    <AppFatePage {...page} record={estateId}>
      {(mode) => {
        const categories = canManageCategories && <EstateCategories mode={mode} />;

        return canManageEstate ? (
          <LoadedTeamSettings
            mode={mode}
            teamEmail={teamEmail}
            emailVerification={emailVerification}
            categories={categories}
          />
        ) : (
          <EstateSettingsPage>{categories}</EstateSettingsPage>
        );
      }}
    </AppFatePage>
  );
}

type LoadedTeamSettingsProps = Pick<Props, "teamEmail" | "emailVerification"> & {
  mode: FatePageMode;
  categories: ReactNode;
};

const LoadedTeamSettings = ({
  mode,
  teamEmail,
  emailVerification,
  categories,
}: LoadedTeamSettingsProps) => {
  const settings = useTeamSettings(mode);
  const canManageMap = hasPermission(useCurrentTeam().access, "map.manage");

  const request = teamWithMembersRequest();
  const { team: teamRef } = usePageRequest(request, { mode });
  useRefetchOnTeamDataChange(request);

  const team = useView(TeamWithMembersView, teamRef);
  const [items = []] = useListView(TeamMemberListView, team?.members);
  const members = useViews(
    TeamMemberView,
    items.map(({ node }) => node),
  );

  if (!settings) {
    return null;
  }

  return (
    <TeamSettingsEditor
      settings={settings}
      members={members}
      refetchMembers={notifyTeamDataChanged}
      teamEmail={<TeamEmailRow teamEmail={teamEmail} emailVerification={emailVerification} />}
      map={canManageMap && <MapSettings mode={mode} />}
      categories={categories}
    />
  );
};
