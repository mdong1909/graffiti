import { useSession } from "@graffiti/lib/client-only/providers/session";
import { FormRow } from "@graffiti/ui/primitives/form-row";
import { Section, Sections } from "@graffiti/ui/primitives/section";
import { Switch } from "@graffiti/ui/primitives/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@graffiti/ui/primitives/tooltip";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { TeamIdView } from "~/client/team/views";
import type { TPublicProfileFormSchema } from "~/components/forms/public-profile-form";
import { PublicProfileForm } from "~/components/forms/public-profile-form";
import { SettingsHeader } from "~/components/general/settings-header";
import { useCurrentTeam } from "~/providers/team";

import type { Props } from "./index.server";

import classes from "~/components/pages/team/team-settings.module.css";

export default function PublicProfilePage({ profile }: Props) {
  const team = useCurrentTeam();

  const { refreshSession } = useSession();

  const [isPublicProfileVisible, setIsPublicProfileVisible] = useState(profile.enabled);
  const [prevProfileEnabled, setPrevProfileEnabled] = useState(profile.enabled);

  if (profile.enabled !== prevProfileEnabled) {
    setPrevProfileEnabled(profile.enabled);
    setIsPublicProfileVisible(profile.enabled);
  }
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);
  const [visibilityError, setVisibilityError] = useState<string | null>(null);

  const fate = useFateClient();
  const [isUpdating, setIsUpdating] = useState(false);

  const updateTeam = async (input: {
    teamId: number;
    data: { profileBio?: string; profileEnabled?: boolean };
  }) => {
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
    setVisibilityError(null);

    try {
      await updateTeam({
        teamId: team.id,
        data: {
          profileEnabled: isVisible,
        },
      });
    } catch {
      setVisibilityError("We were unable to set your public profile to public. Please try again.");

      setIsPublicProfileVisible(!isVisible);
    }
  };

  return (
    <div>
      <SettingsHeader
        title="Public Profile"
        subtitle="You can choose to enable or disable the profile for public view."
      />

      <Sections>
        <Section title="Visibility" card>
          <FormRow
            label="Show public profile"
            description="Let anyone with the link see your team's profile."
            error={visibilityError}
          >
            {({ labelId, descriptionId }) => (
              <Tooltip open={isTooltipOpen} onOpenChange={setIsTooltipOpen}>
                <TooltipTrigger asChild>
                  <div>
                    <Switch
                      aria-labelledby={labelId}
                      aria-describedby={descriptionId}
                      disabled={isUpdating}
                      checked={isPublicProfileVisible}
                      onCheckedChange={togglePublicProfileVisibility}
                    />
                  </div>
                </TooltipTrigger>

                <TooltipContent className={classes.visibilityTooltip}>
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
            )}
          </FormRow>
        </Section>

        <Section title="Profile">
          <PublicProfileForm profile={profile} onProfileUpdate={onProfileUpdate} />
        </Section>
      </Sections>
    </div>
  );
}
