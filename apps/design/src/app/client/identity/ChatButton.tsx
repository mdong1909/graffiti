import { linkAttributes } from "@graffiti/shared/links.ts";
import { Button, Tooltip } from "@mantine/core";
import type { ButtonProps } from "@mantine/core";

import chat from "../../tools/chat/tool.ts";
import { integrationHref } from "../../tools/integrations/links.ts";
import { messageUnavailable } from "./chatDm.ts";

import classes from "./ChatButton.module.css";

/**
 * "Message" with the Chat tool's icon, opening `href` (a direct message, `googleChatDmUrl`) in
 * a new tab. With no `href` it shows as unavailable, whatever `variant` and `color` say: dashed
 * and quiet, with Google Chat's reason as its tip, linking to Google Chat's entry in Integrations.
 * `pending` draws it disabled in its `variant` while the direct message is looked up, the same
 * size, so nothing moves when it arrives.
 */
export function ChatButton({
  href,
  name,
  pending = false,
  variant = "default",
  color,
  ...props
}: { href: string | null; name: string; pending?: boolean | undefined } & Omit<
  ButtonProps,
  "children"
>) {
  const ChatIcon = chat.icon;
  const icon = <ChatIcon size={14} color={`var(--mantine-color-${chat.color}-filled)`} />;
  if (pending) {
    return (
      <Button
        variant={variant}
        {...(color !== undefined && { color })}
        size="xs"
        leftSection={icon}
        aria-label={`Message ${name} on Google Chat`}
        {...props}
        disabled
      >
        Message
      </Button>
    );
  }
  if (href) {
    return (
      <Tooltip label={`Message ${name} on Google Chat`}>
        <Button
          component="a"
          href={href}
          {...linkAttributes(href)}
          variant={variant}
          {...(color !== undefined && { color })}
          size="xs"
          leftSection={icon}
          aria-label={`Message ${name} on Google Chat`}
          {...props}
        >
          Message
        </Button>
      </Tooltip>
    );
  }
  return (
    <Tooltip
      label={messageUnavailable()}
      multiline
      w={280}
      withArrow
      openDelay={150}
      position="bottom-start"
    >
      <Button
        component="a"
        href={integrationHref("google-chat")}
        size="xs"
        leftSection={icon}
        aria-label={messageUnavailable()}
        {...props}
        variant="default"
        classNames={{ root: classes.unavailable, label: classes.unavailableLabel }}
      >
        Message
      </Button>
    </Tooltip>
  );
}
