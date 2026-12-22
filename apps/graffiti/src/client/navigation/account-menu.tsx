import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { AvatarWithText } from "@graffiti/ui/primitives/avatar";
import { Button } from "@graffiti/ui/primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@graffiti/ui/primitives/dropdown-menu";
import { useSession } from "@graffiti/ui/providers/session";
import { CaretUpDownIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { auth } from "void/client";

import classes from "./account-menu.module.css";

export const AccountMenu = () => {
  const { user, team } = useSession();

  const canManageSite = team !== null && hasPermission(team.currentTeamRole, "site.manage");
  const canManageTeam = team !== null && hasPermission(team.currentTeamRole, "estate.manage");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button data-testid="account-menu" variant="none" className={classes.trigger}>
          <AvatarWithText
            avatarSrc={formatAvatarUrl(user.avatarImageId)}
            avatarFallback={extractInitials(user.name || user.email)}
            primaryText={user.name || user.email}
            secondaryText={team ? TEAM_MEMBER_ROLE_MAP[team.currentTeamRole] : user.email}
            rightSideComponent={<CaretUpDownIcon size={16} className={classes.triggerChevron} />}
            textSectionClassName={classes.triggerText}
          />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">
        {canManageSite && (
          <DropdownMenuItem asChild>
            <Link href="/admin">Admin panel</Link>
          </DropdownMenuItem>
        )}

        {canManageTeam && (
          <DropdownMenuItem asChild>
            <Link href="/settings/general">Settings</Link>
          </DropdownMenuItem>
        )}

        <DropdownMenuItem asChild>
          <Link href="/settings/profile">Account</Link>
        </DropdownMenuItem>

        <DropdownMenuItem onSelect={async () => auth.signOut()}>Sign Out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
