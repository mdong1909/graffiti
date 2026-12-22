import { Input } from "@graffiti/ui/primitives/input";
import { Section, Sections } from "@graffiti/ui/primitives/section";
import { Tabs, TabsList, TabsTrigger } from "@graffiti/ui/primitives/tabs";
import { Box, Group } from "@mantine/core";
import { Link, useRouter } from "@void/react";

import { SettingsHeader } from "~/client/settings/settings-header";
import { TeamMemberInviteDialog } from "~/client/team/team-member-invite-dialog";
import { TeamMemberInvitesTable } from "~/client/team/team-member-invites-table";
import { TeamMembersTable } from "~/client/team/team-members-table";
import { toHref } from "~/client/url/href";
import { useSearchParams } from "~/client/url/use-search-params";
import { useSearchQueryInput } from "~/client/url/use-search-query-input";

import classes from "~/client/settings/settings-pages.module.css";

export default function TeamsSettingsMembersPage() {
  const [searchParams] = useSearchParams();
  const { path } = useRouter();

  const [searchQuery, setSearchQuery] = useSearchQueryInput();

  const currentTab = searchParams.get("tab") === "invites" ? "invites" : "members";

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Team Members"
        subtitle="Manage the members or invite new members."
      >
        <TeamMemberInviteDialog />
      </SettingsHeader>

      <Sections>
        <Section>
          <Group justify="space-between" wrap="nowrap" gap="md">
            <Box flex={1}>
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search"
              />
            </Box>

            <Tabs value={currentTab} className={classes.tabs}>
              <TabsList>
                <TabsTrigger className={classes.tab} value="members" asChild>
                  <Link href={toHref(path)}>Active</Link>
                </TabsTrigger>

                <TabsTrigger className={classes.tab} value="invites" asChild>
                  <Link href={toHref(`${path}?tab=invites`)}>Pending</Link>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </Group>

          {currentTab === "invites" ? (
            <TeamMemberInvitesTable key="invites" />
          ) : (
            <TeamMembersTable key="members" />
          )}
        </Section>
      </Sections>
    </div>
  );
}
