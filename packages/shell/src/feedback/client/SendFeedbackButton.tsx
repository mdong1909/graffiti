import type { FeedbackHost } from "@graffiti/shared/feedback/client/host.ts";
import { ShortcutHint } from "@graffiti/ui/ShortcutHint";
import { useShortcut, useShortcutProps } from "@graffiti/ui/shortcuts";
import type { Shortcut } from "@graffiti/ui/shortcuts";
import { ShortcutTooltip } from "@graffiti/ui/ShortcutTooltip";
import { Button } from "@mantine/core";
import { ChatCenteredTextIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useEffect, useRef } from "react";

import { notePage, pageTitle } from "./context.ts";
import { FeedbackComposer } from "./FeedbackComposer.tsx";
import { toggleFeedback, useFeedbackComposer } from "./store.ts";

import classes from "./SendFeedbackButton.module.css";

/**
 * The header's Feedback button, on every page, phones included, and `shortcut` anywhere: the
 * icon and its label, and the icon alone on a phone. It opens the composer, which it mounts,
 * sending through `host`.
 */
export function SendFeedbackButton({ host, shortcut }: { host: FeedbackHost; shortcut: Shortcut }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const { opened } = useFeedbackComposer();
  useShortcut(shortcut, toggleFeedback);
  const shortcutProps = useShortcutProps(shortcut);
  usePageTrail(host.pageTitle);
  return (
    <>
      <ShortcutTooltip
        shortcut={shortcut}
        showsKeys
        label="Send feedback"
        position="bottom"
        openDelay={250}
      >
        <Button
          ref={anchor}
          variant={opened ? "light" : "subtle"}
          color="gray"
          radius="md"
          classNames={{ root: classes.button, section: classes.icon, label: classes.label }}
          leftSection={<ChatCenteredTextIcon size={18} weight={opened ? "fill" : "regular"} />}
          rightSection={<ShortcutHint shortcut={shortcut} />}
          aria-label="Send feedback"
          aria-expanded={opened}
          aria-haspopup="dialog"
          onClick={toggleFeedback}
          {...shortcutProps}
        >
          Feedback
        </Button>
      </ShortcutTooltip>
      <FeedbackComposer anchor={anchor} host={host} />
    </>
  );
}

/**
 * Notes each page opened, for the pages sent with feedback. Its title arrives after the page
 * shows, so the page is noted again a moment later with it.
 */
function usePageTrail(own: FeedbackHost["pageTitle"]) {
  const { path } = useRouter();
  useEffect(() => {
    const note = () =>
      notePage({ title: pageTitle(document.title, own).slice(0, 200), path: path.slice(0, 2000) });
    note();
    const later = setTimeout(note, 1500);
    return () => clearTimeout(later);
  }, [path, own]);
}
