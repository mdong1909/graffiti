import { useSession } from '@graffiti/lib/client-only/providers/session';
import { cn } from '@graffiti/ui/lib/utils';
import { Switch } from '@graffiti/ui/primitives/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@graffiti/ui/primitives/tooltip';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useEffect, useState } from 'react';
import { useFateClient } from 'react-fate';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { TeamIdView } from '~/client/team/views';
import type { TPublicProfileFormSchema } from '~/components/forms/public-profile-form';
import { PublicProfileForm } from '~/components/forms/public-profile-form';
import { SettingsHeader } from '~/components/general/settings-header';
import { useCurrentTeam } from '~/providers/team';

import type { Props } from './index.server';

export default function PublicProfilePage({ profile }: Props) {
  const { toast } = useToast();

  const team = useCurrentTeam();

  const { refreshSession } = useSession();

  const [isPublicProfileVisible, setIsPublicProfileVisible] = useState(profile.enabled);
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);

  const fate = useFateClient();
  const [isUpdating, setIsUpdating] = useState(false);

  const updateTeam = async (input: { teamId: number; data: { profileBio?: string; profileEnabled?: boolean } }) => {
    setIsUpdating(true);

    try {
      await unwrapMutation(
        fate.mutations.team.update({
          input,
          view: TeamIdView,
        }),
      );

      await refreshSession();
    } finally {
      setIsUpdating(false);
    }
  };

  const onProfileUpdate = async (data: TPublicProfileFormSchema) => {
    await updateTeam({
      teamId: team.id,
      data: {
        ...data,
        profileEnabled: isPublicProfileVisible,
      },
    });

    if (!isPublicProfileVisible) {
      setIsTooltipOpen(true);
    }
  };

  const togglePublicProfileVisibility = async (isVisible: boolean) => {
    setIsTooltipOpen(false);

    if (isUpdating) {
      return;
    }

    setIsPublicProfileVisible(isVisible);

    try {
      await updateTeam({
        teamId: team.id,
        data: {
          profileEnabled: isVisible,
        },
      });
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'We were unable to set your public profile to public. Please try again.',
        variant: 'destructive',
      });

      setIsPublicProfileVisible(!isVisible);
    }
  };

  useEffect(() => {
    setIsPublicProfileVisible(profile.enabled);
  }, [profile.enabled]);

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Public Profile"
        subtitle="You can choose to enable or disable the profile for public view."
      >
        <Tooltip open={isTooltipOpen} onOpenChange={setIsTooltipOpen}>
          <TooltipTrigger asChild>
            <div
              className={cn('flex flex-row items-center justify-center space-x-2 text-muted-foreground/50 text-xs', {
                '[&>*:first-child]:text-muted-foreground': !isPublicProfileVisible,
                '[&>*:last-child]:text-muted-foreground': isPublicProfileVisible,
              })}
            >
              <span>Hide</span>
              <Switch
                disabled={isUpdating}
                checked={isPublicProfileVisible}
                onCheckedChange={togglePublicProfileVisibility}
              />
              <span>Show</span>
            </div>
          </TooltipTrigger>

          <TooltipContent className="max-w-[40ch] space-y-2 py-2 text-muted-foreground">
            {isPublicProfileVisible ? (
              <>
                <p>
                  Profile is currently <strong>visible</strong>.
                </p>

                <p>Toggle the switch to hide your profile from the public.</p>
              </>
            ) : (
              <>
                <p>
                  Profile is currently <strong>hidden</strong>.
                </p>

                <p>Toggle the switch to show your profile to the public.</p>
              </>
            )}
          </TooltipContent>
        </Tooltip>
      </SettingsHeader>

      <PublicProfileForm profile={profile} onProfileUpdate={onProfileUpdate} />
    </div>
  );
}
