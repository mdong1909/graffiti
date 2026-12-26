import type { FeedbackHost } from "@graffiti/shared/feedback/client/host.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { ShortcutHint } from "@graffiti/ui/ShortcutHint";
import { useShortcut, useShortcutProps } from "@graffiti/ui/shortcuts";
import type { Shortcut } from "@graffiti/ui/shortcuts";
import { ShortcutTooltip } from "@graffiti/ui/ShortcutTooltip";
import { Button } from "@mantine/core";
import { ChatCenteredTextIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { listenForErrors, notePage, pageTitle } from "./context.ts";
import type { FeedbackComposer } from "./FeedbackComposer.tsx";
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
  const composer = useComposer(opened);
  useShortcut(shortcut, toggleFeedback, { inText: true, inLayers: true });
  const shortcutProps = useShortcutProps(shortcut);
  usePageTrail(host.pageTitle);
  // From the page's start, so feedback carries the errors from before the composer opened.
  useEffect(listenForErrors, []);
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
          onPointerEnter={composer.load}
          onFocus={composer.load}
          {...shortcutProps}
        >
          Feedback
        </Button>
      </ShortcutTooltip>
      {composer.Loaded && <composer.Loaded anchor={anchor} host={host} />}
      {composer.failed && opened && (
        <ControlNote size="xs">Couldn’t load the feedback form.</ControlNote>
      )}
    </>
  );
}

/**
 * The composer, loaded as someone reaches for the button or opens it, since the button is on every
 * page and few visits open it. It isn't a `lazy` component: React holds back what a `Suspense`
 * shows for 300ms, even when it has already loaded.
 */
function useComposer(opened: boolean) {
  const [Loaded, setLoaded] = useState<typeof FeedbackComposer | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    import("./FeedbackComposer.tsx").then(
      (module) => {
        setLoaded(() => module.FeedbackComposer);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, []);
  useEffect(() => {
    if (opened) {
      load();
    }
  }, [opened, load]);
  return { Loaded, failed, load };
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
