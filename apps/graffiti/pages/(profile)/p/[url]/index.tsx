import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { Avatar, AvatarFallback, AvatarImage } from "@graffiti/ui/primitives/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@graffiti/ui/primitives/tooltip";
import { Group, Stack, Text, Title } from "@mantine/core";
import { DateTime } from "luxon";

import type { Props } from "./index.server";

import classes from "~/components/pages/profile/profile.module.css";

const BADGE_DATA = {
  Premium: {
    imageSrc: "/static/premium-user-badge.svg",
    name: "Premium",
  },
  EarlySupporter: {
    imageSrc: "/static/early-supporter-badge.svg",
    name: "Early supporter",
  },
};

export default function PublicProfilePage({ publicProfile }: Props) {
  const { profile } = publicProfile;

  return (
    <div className={classes.profile}>
      <Stack align="center" gap={0}>
        <Avatar className={classes.avatar}>
          {publicProfile.avatarImageId && (
            <AvatarImage src={formatAvatarUrl(publicProfile.avatarImageId)} />
          )}

          <AvatarFallback className={classes.avatarFallback}>
            {extractInitials(publicProfile.name)}
          </AvatarFallback>
        </Avatar>

        <Group gap="xs" justify="center" mt="md">
          <Title order={2} className={classes.profileName}>
            {publicProfile.name}
          </Title>

          {publicProfile.badge && (
            <Tooltip>
              <TooltipTrigger>
                <img
                  alt="Profile badge"
                  src={BADGE_DATA[publicProfile.badge.type].imageSrc}
                  height={24}
                  width={24}
                />
              </TooltipTrigger>

              <TooltipContent className={classes.badgeTooltip}>
                <img
                  className={classes.badgeTooltipImage}
                  alt="Profile badge"
                  src={BADGE_DATA[publicProfile.badge.type].imageSrc}
                  height={24}
                  width={24}
                />

                <div>
                  <Text fw={600}>{BADGE_DATA[publicProfile.badge.type].name}</Text>
                  <Text c="dimmed" size="sm" mt={2}>
                    Since {DateTime.fromJSDate(publicProfile.badge.since).toFormat("LLL ‘yy")}
                  </Text>
                </div>
              </TooltipContent>
            </Tooltip>
          )}
        </Group>

        <Stack gap={4} mt="md" align="center">
          {(profile.bio ?? "").split("\n").map((line, index) => (
            <Text key={index} c="dimmed" size="sm" ta="center" className={classes.bioLine}>
              {line}
            </Text>
          ))}
        </Stack>
      </Stack>
    </div>
  );
}
