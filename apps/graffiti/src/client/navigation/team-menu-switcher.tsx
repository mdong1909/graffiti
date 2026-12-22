import { EXTENDED_TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { isAdmin } from "@graffiti/shared/utils/is-admin.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { canExecuteTeamAction } from "@graffiti/shared/utils/teams.ts";
import { AvatarWithText } from "@graffiti/ui/primitives/avatar";
import { Button } from "@graffiti/ui/primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@graffiti/ui/primitives/dropdown-menu";
import { useSession } from "@graffiti/ui/providers/session";
import {
  CaretUpDownIcon,
  GearIcon,
  PlusIcon,
  SlidersHorizontalIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useMemo, useState } from "react";
import { auth } from "void/client";

import { useOptionalCurrentTeam } from "~/client/team/team-provider";

import classes from "./team-menu-switcher.module.css";

export const TeamMenuSwitcher = () => {
  const { user, teams } = useSession();

  const [isOpen, setIsOpen] = useState(false);

  const isUserAdmin = isAdmin(user);

  const currentTeam = useOptionalCurrentTeam();

  const canAccessTeamSettings =
    currentTeam && canExecuteTeamAction("MANAGE_TEAM", currentTeam.currentTeamRole);

  const formatAvatarFallback = (name?: string) => {
    if (name !== undefined) {
      return name.slice(0, 1).toUpperCase();
    }

    return user.name ? extractInitials(user.name) : user.email.slice(0, 1).toUpperCase();
  };

  const dropdownMenuAvatarText = useMemo(() => {
    if (currentTeam) {
      return {
        avatarSrc: formatAvatarUrl(currentTeam.avatarImageId),
        avatarFallback: formatAvatarFallback(currentTeam.name),
        primaryText: currentTeam.name,
        secondaryText: EXTENDED_TEAM_MEMBER_ROLE_MAP[currentTeam.currentTeamRole],
      };
    }

    return {
      avatarSrc: formatAvatarUrl(user.avatarImageId),
      avatarFallback: formatAvatarFallback(user.name ?? user.email),
      primaryText: user.name,
      secondaryText: "Personal Account",
    };
  }, [currentTeam, user]);

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button data-testid="menu-switcher" variant="none" className={classes.trigger}>
          <AvatarWithText
            avatarSrc={dropdownMenuAvatarText.avatarSrc}
            avatarFallback={dropdownMenuAvatarText.avatarFallback}
            primaryText={dropdownMenuAvatarText.primaryText}
            secondaryText={dropdownMenuAvatarText.secondaryText}
            rightSideComponent={<CaretUpDownIcon size={16} className={classes.triggerChevron} />}
            textSectionClassName={classes.triggerText}
          />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent className={classes.content} align="end" forceMount>
        <div className={classes.columns}>
          <div className={classes.teamColumn}>
            <div className={classes.columnHeader}>
              <h3 className={classes.columnTitle}>
                <UsersIcon size={14} className={classes.columnIcon} />
                Teams
              </h3>
            </div>
            <div className={classes.columnBody}>
              {teams.map((team) => (
                <div className={classes.row} key={team.id}>
                  <DropdownMenuItem
                    className={classes.item}
                    data-highlighted={team.id === currentTeam?.id}
                    asChild
                  >
                    <Link href={`/t/${team.url}`} className={classes.itemLink}>
                      <span
                        className={classes.itemName}
                        data-selected={team.id === currentTeam?.id}
                      >
                        {team.name}
                      </span>
                    </Link>
                  </DropdownMenuItem>

                  {canExecuteTeamAction("MANAGE_TEAM", team.currentTeamRole) && (
                    <div className={classes.settingsLinkWrapper}>
                      <Link
                        href={`/t/${team.url}/settings/general`}
                        className={classes.settingsLink}
                      >
                        <SlidersHorizontalIcon size={14} />
                      </Link>
                    </div>
                  )}
                </div>
              ))}

              <Button variant="ghost" className={classes.createButton} asChild>
                <Link href="/settings/teams?action=add-team">
                  <PlusIcon size={16} className={classes.createIcon} />
                  Create Team
                </Link>
              </Button>
            </div>
          </div>

          <div className={classes.sideColumn}>
            <div className={classes.columnHeader}>
              <h3 className={classes.columnTitle}>
                <GearIcon size={14} className={classes.columnIcon} />
                Settings
              </h3>
            </div>
            <div className={classes.columnBody}>
              {isUserAdmin && (
                <DropdownMenuItem className={classes.item} asChild>
                  <Link href="/admin">Admin panel</Link>
                </DropdownMenuItem>
              )}

              <DropdownMenuItem className={classes.item} asChild>
                <Link
                  href={
                    canAccessTeamSettings
                      ? `/t/${currentTeam.url}/settings/general`
                      : "/settings/profile"
                  }
                >
                  Settings
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem className={classes.item} asChild>
                <Link href="/settings/profile">Account</Link>
              </DropdownMenuItem>

              <DropdownMenuItem className={classes.item} onSelect={async () => auth.signOut()}>
                Sign Out
              </DropdownMenuItem>
            </div>
          </div>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
