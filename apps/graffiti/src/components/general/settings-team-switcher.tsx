import { useSession } from "@graffiti/lib/client-only/providers/session";
import { EXTENDED_TEAM_MEMBER_ROLE_MAP } from "@graffiti/lib/constants/teams-translations";
import { formatAvatarUrl } from "@graffiti/lib/utils/avatars";
import { getSettingsNavGroups } from "@graffiti/lib/utils/settings-nav";
import { computeSwitcherContinuityPath } from "@graffiti/lib/utils/settings-switcher";
import { canExecuteTeamAction } from "@graffiti/lib/utils/teams";
import { AvatarWithText } from "@graffiti/ui/primitives/avatar";
import { Button } from "@graffiti/ui/primitives/button";
import { Input } from "@graffiti/ui/primitives/input";
import { Popover, PopoverContent, PopoverTrigger } from "@graffiti/ui/primitives/popover";
import { CaretUpDownIcon, MagnifyingGlassIcon, PlusIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useMemo, useState } from "react";

import { toHref } from "~/client/href";

import classes from "./settings-switcher.module.css";

const SEARCH_THRESHOLD = 5;

export type SettingsTeamSwitcherProps = {
  currentTeamUrl: string | null;
};

export const SettingsTeamSwitcher = ({ currentTeamUrl }: SettingsTeamSwitcherProps) => {
  const { teams } = useSession();
  const router = useRouter();
  const pathname = router.path;

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");

  const manageableTeams = useMemo(
    () => teams.filter((team) => canExecuteTeamAction("MANAGE_TEAM", team.currentTeamRole)),
    [teams],
  );

  const currentTeam =
    manageableTeams.find((team) => team.url === currentTeamUrl) ?? manageableTeams[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    if (!q) {
      return manageableTeams;
    }

    return manageableTeams.filter((team) => team.name.toLowerCase().includes(q));
  }, [manageableTeams, query]);

  const handleSelect = (teamUrl: string) => {
    const destinationTeam = manageableTeams.find((team) => team.url === teamUrl);

    if (!destinationTeam) {
      return;
    }

    const destinationGroup = getSettingsNavGroups({
      team: {
        url: destinationTeam.url,
        currentTeamRole: destinationTeam.currentTeamRole,
        teamClaim: destinationTeam.teamClaim,
      },
    }).team;

    if (!destinationGroup) {
      return;
    }

    setIsOpen(false);

    void router.visit(
      toHref(
        computeSwitcherContinuityPath({
          currentPath: pathname,
          destinationPaths: destinationGroup.items.map((item) => item.path),
          fallbackPath: destinationGroup.items[0].path,
        }),
      ),
    );
  };

  if (!currentTeam) {
    return null;
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          data-testid="settings-team-switcher-trigger"
          className={classes.trigger}
        >
          <AvatarWithText
            className={classes.triggerContent}
            avatarClass={classes.avatar}
            avatarSrc={formatAvatarUrl(currentTeam.avatarImageId)}
            avatarFallback={currentTeam.name.slice(0, 1).toUpperCase()}
            primaryText={<span className={classes.triggerName}>{currentTeam.name}</span>}
            rightSideComponent={<CaretUpDownIcon size={16} className={classes.chevron} />}
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className={classes.content}
        data-testid="settings-team-switcher-content"
      >
        {manageableTeams.length >= SEARCH_THRESHOLD && (
          <div className={classes.searchSection}>
            <div className={classes.searchField}>
              <MagnifyingGlassIcon size={16} className={classes.searchIcon} />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search teams…"
                className={classes.searchInput}
                data-testid="settings-team-switcher-search"
              />
            </div>
          </div>
        )}

        <ul className={classes.list}>
          {filtered.map((team) => {
            const isCurrent = team.url === currentTeam.url;
            return (
              <li key={team.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(team.url)}
                  className={classes.item}
                  data-current={isCurrent}
                  data-testid={`settings-team-switcher-item-${team.url}`}
                >
                  <AvatarWithText
                    avatarClass={classes.avatar}
                    avatarSrc={formatAvatarUrl(team.avatarImageId)}
                    avatarFallback={team.name.slice(0, 1).toUpperCase()}
                    primaryText={
                      <span className={isCurrent ? classes.currentName : undefined}>
                        {team.name}
                      </span>
                    }
                    secondaryText={EXTENDED_TEAM_MEMBER_ROLE_MAP[team.currentTeamRole]}
                  />
                </button>
              </li>
            );
          })}
        </ul>

        <div className={classes.footer}>
          <Button
            variant="ghost"
            asChild
            className={classes.createButton}
            data-testid="settings-team-switcher-create"
          >
            <a href="/settings/teams?action=add-team">
              <PlusIcon size={16} className={classes.createIcon} />
              Create team
            </a>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
