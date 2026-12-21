import { useSession } from '@graffiti/lib/client-only/providers/session';
import { EXTENDED_TEAM_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/teams-translations';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { isAdmin } from '@graffiti/lib/utils/is-admin';
import { extractInitials } from '@graffiti/lib/utils/recipient-formatter';
import { canExecuteTeamAction } from '@graffiti/lib/utils/teams';
import { cn } from '@graffiti/ui/lib/utils';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Button } from '@graffiti/ui/primitives/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@graffiti/ui/primitives/dropdown-menu';
import { Link } from '@void/react';
import { ChevronsUpDown, Plus, Settings2Icon, SettingsIcon, UsersIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { auth } from 'void/client';

import { useOptionalCurrentTeam } from '~/providers/team';

export const TeamMenuSwitcher = () => {
  const { user, teams } = useSession();

  const [isOpen, setIsOpen] = useState(false);

  const isUserAdmin = isAdmin(user);

  const currentTeam = useOptionalCurrentTeam();

  const canAccessTeamSettings = currentTeam && canExecuteTeamAction('MANAGE_TEAM', currentTeam.currentTeamRole);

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
      secondaryText: 'Personal Account',
    };
  }, [currentTeam, user]);

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          data-testid="menu-switcher"
          variant="none"
          className="relative flex h-12 flex-row items-center px-0 py-2 ring-0 focus:outline-none focus-visible:border-0 focus-visible:ring-0 focus-visible:ring-transparent md:px-2"
        >
          <AvatarWithText
            avatarSrc={dropdownMenuAvatarText.avatarSrc}
            avatarFallback={dropdownMenuAvatarText.avatarFallback}
            primaryText={dropdownMenuAvatarText.primaryText}
            secondaryText={dropdownMenuAvatarText.secondaryText}
            rightSideComponent={<ChevronsUpDown className="ml-auto h-4 w-4 text-muted-foreground" />}
            textSectionClassName="hidden lg:flex"
          />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        className={cn('z-[60] ml-6 flex w-full divide-x divide-border p-0 md:ml-0 md:min-w-[28rem]')}
        align="end"
        forceMount
      >
        <div className="flex h-[400px] w-full divide-x">
          <div className="flex w-full flex-col md:w-1/2">
            <div className="flex h-12 items-center border-b p-2">
              <h3 className="flex items-center px-2 font-medium text-muted-foreground text-sm">
                <UsersIcon className="mr-2 h-3.5 w-3.5" />
                Teams
              </h3>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto p-1.5">
              {teams.map((team) => (
                <div className="group relative" key={team.id}>
                  <DropdownMenuItem
                    className={cn('w-full px-4 py-2 text-muted-foreground', team.id === currentTeam?.id && 'bg-accent')}
                    asChild
                  >
                    <Link href={`/t/${team.url}`} className="flex items-center space-x-2 pr-8">
                      <span
                        className={cn('min-w-0 flex-1 truncate', {
                          'font-semibold': team.id === currentTeam?.id,
                        })}
                      >
                        {team.name}
                      </span>
                    </Link>
                  </DropdownMenuItem>

                  {canExecuteTeamAction('MANAGE_TEAM', team.currentTeamRole) && (
                    <div className="absolute top-0 right-0 bottom-0 flex items-center justify-center">
                      <Link
                        href={`/t/${team.url}/settings/general`}
                        className="mr-2 rounded-sm border p-1 text-muted-foreground transition-opacity duration-200 group-hover:opacity-100 md:opacity-0"
                      >
                        <Settings2Icon className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  )}
                </div>
              ))}

              <Button variant="ghost" className="w-full justify-start" asChild>
                <Link href="/settings/teams?action=add-team">
                  <Plus className="mr-2 h-4 w-4" />
                  Create Team
                </Link>
              </Button>
            </div>
          </div>

          <div className="hidden w-1/2 flex-col md:flex">
            <div className="flex h-12 items-center border-b p-2">
              <h3 className="flex items-center px-2 font-medium text-muted-foreground text-sm">
                <SettingsIcon className="mr-2 h-3.5 w-3.5" />
                Settings
              </h3>
            </div>
            <div className="flex-1 overflow-y-auto p-1.5">
              {isUserAdmin && (
                <DropdownMenuItem className="px-4 py-2 text-muted-foreground" asChild>
                  <Link href="/admin">Admin panel</Link>
                </DropdownMenuItem>
              )}

              <DropdownMenuItem className="px-4 py-2 text-muted-foreground" asChild>
                <Link href={canAccessTeamSettings ? `/t/${currentTeam.url}/settings/general` : '/settings/profile'}>
                  Settings
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem className="px-4 py-2 text-muted-foreground" asChild>
                <Link href="/settings/profile">Account</Link>
              </DropdownMenuItem>

              <DropdownMenuItem
                className="hover:!text-muted-foreground px-4 py-2 text-muted-foreground"
                onSelect={async () => auth.signOut()}
              >
                Sign Out
              </DropdownMenuItem>
            </div>
          </div>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
