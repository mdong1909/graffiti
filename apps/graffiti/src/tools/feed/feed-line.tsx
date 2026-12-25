import { lineText } from "@graffiti/shared/lines/lineSentence.ts";
import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { AppLink } from "@graffiti/ui/AppLink";
import { EventLine } from "@graffiti/ui/EventLine";
import { InlineReference } from "@graffiti/ui/InlineReference";
import { LineSentence } from "@graffiti/ui/lines/LineSentence";
import { Mark } from "@graffiti/ui/Mark";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { Avatar } from "@mantine/core";

import type { Tool } from "../define";
import type { FeedEventRow } from "./views";

type FeedLineProps = {
  event: FeedEventRow;
  /** The tool that reported it. */
  tool: Tool;
};

/** One thing that happened: who did it, what, and to which file or contract, which it opens. */
export const FeedLine = ({ event, tool }: FeedLineProps) => {
  const { actorName, avatarImageId, title, sentence, detail, href, at } = event;
  const ending = detail ? `: “${detail}”` : "";

  return (
    <EventLine
      quiet
      mark={
        actorName === null ? (
          <Mark icon={tool.icon} color={tool.color} size="xs" />
        ) : (
          <Avatar size={20} src={formatAvatarUrl(avatarImageId)} alt="">
            {extractInitials(actorName)}
          </Avatar>
        )
      }
      time={<RelativeTime at={at} />}
      title={`${lineText(sentence, { actor: actorName ?? "", target: title })}${ending}`}
    >
      <LineSentence
        sentence={sentence}
        actor={<strong>{actorName}</strong>}
        target={
          <InlineReference
            href={href ?? undefined}
            component={href === null ? undefined : AppLink}
            mark={<tool.icon weight="bold" />}
            markColor="var(--tool-color)"
            style={toolColorVars(tool.color)}
            label={title}
          />
        }
      />
      {ending}
    </EventLine>
  );
};
