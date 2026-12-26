import { PHONE_QUERY } from "@graffiti/client/phone.ts";
import { FloatingPanel } from "@graffiti/ui/FloatingPanel";
import { revealShortcuts, useShortcut } from "@graffiti/ui/shortcuts";
import { ActionIcon, Stack, Text, Tooltip } from "@mantine/core";
import { ArrowLeftIcon, ArrowsOutSimpleIcon, QuestionIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { Link, useRouter } from "@void/react";
import type { LinkProps } from "@void/react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { PagePart } from "../PagePart.tsx";
import type { HelpStore } from "./helpStore.ts";
import { CLOSE_HELP, OPEN_HELP } from "./shortcuts.ts";

/** The query parameter that opens Help over any page: `?help=shortcuts`, or `?help=` for its home. */
export const HELP_PARAM = "help";

/** What Help's header shows for a topic. */
export interface HelpTopicHeading {
  title: string;
  description: string;
  icon: Icon;
}

/** An app's Help topics, as the panel needs them. */
export interface HelpTopics<Topic extends string> {
  heading: (topic: Topic) => HelpTopicHeading;
  /** Whether `?help=` names a topic; anything else opens Help's home. */
  isTopic: (value: string) => value is Topic;
  /** The topic `?` opens: the app's keyboard shortcuts. */
  shortcuts: Topic;
  /** `false` for an app whose Help is that one topic, which then has no home to go back to. */
  hasHome?: boolean | undefined;
  /** A topic's own page, or Help's for `null`, for Open as a page. Leave out without pages. */
  href?: ((topic: Topic | null) => LinkProps["href"]) | undefined;
}

/** What `?help=` asks for: a topic, Help's home (`home`, for an empty or unknown value), or nothing. */
export function helpFromParam<Topic extends string>(
  topics: Pick<HelpTopics<Topic>, "isTopic">,
  value: string | null,
): Topic | "home" | null {
  if (value === null) {
    return null;
  }
  return topics.isTopic(value) ? value : "home";
}

/**
 * The Help panel: a `FloatingPanel` at the bottom right, wider than most for reading, over the
 * page without dimming it, and filling the screen on a phone. It stays open while you use the
 * page behind it, so a click away doesn't close it, but on a phone going to a page does, since there
 * it would cover it. A tap on `?` toggles it at the app's shortcuts topic, and holding `?` shows every
 * control's keys on the page until it's let go;
 * anything else opens it through the store. `?help=<topic>` on any address opens it there, and
 * the address follows the panel while it's open, so it can be shared. `children` draws a topic's
 * body under its description, or Help's home for `null`, in a `PagePart`, so it can load lazily.
 * It fills the screen's height, as its topics change its length; an app whose Help is short
 * passes `fill={false}` so the panel fits its content.
 */
export function HelpPanel<Topic extends string>({
  store,
  topics,
  fill = true,
  children,
}: {
  store: HelpStore<Topic>;
  topics: HelpTopics<Topic>;
  fill?: boolean | undefined;
  children: (topic: Topic | null) => ReactNode;
}) {
  const { openHelp, closeHelp, toggleHelp } = store;
  const { open, topic } = store.useHelpPanel();
  const router = useRouter();
  const panel = useRef<HTMLDivElement>(null);

  useShortcut(OPEN_HELP, () => toggleHelp(topics.shortcuts), {
    hold: revealShortcuts,
  });

  // `?help=` opens it when the page loads, and when a link leads to an address with one. It's the
  // router's address, since the browser's own is still the last page's as a followed link starts.
  const { href } = router.url;
  useEffect(() => {
    const asked = helpFromParam(topics, new URL(href).searchParams.get(HELP_PARAM));
    if (asked) {
      openHelp(asked === "home" ? null : asked);
    }
  }, [openHelp, topics, href]);

  const { path } = router;
  const shownPath = useRef(path);
  useEffect(() => {
    if (shownPath.current === path) {
      return;
    }
    shownPath.current = path;
    if (window.matchMedia(PHONE_QUERY).matches && !new URL(href).searchParams.has(HELP_PARAM)) {
      closeHelp();
    }
  }, [closeHelp, href, path]);

  // The address says where Help is open, without a navigation, so the page behind stays as it is.
  useEffect(() => {
    const url = new URL(window.location.href);
    const wanted = open ? (topic ?? "") : null;
    if (url.searchParams.get(HELP_PARAM) === wanted) {
      return;
    }
    if (wanted === null) {
      url.searchParams.delete(HELP_PARAM);
    } else {
      url.searchParams.set(HELP_PARAM, wanted);
    }
    window.history.replaceState(window.history.state, "", url);
  }, [open, topic, href]);

  // Changing topic starts the new one at its top, with focus in it.
  const shownTopic = useRef(topic);
  useEffect(() => {
    if (!open || shownTopic.current === topic) {
      return;
    }
    shownTopic.current = topic;
    const element = panel.current;
    element?.querySelector("[data-floating-panel-body]")?.scrollTo({ top: 0 });
    element?.focus({ preventScroll: true });
  }, [open, topic]);

  // Closing keeps the topic on screen while the panel leaves.
  const [kept, setKept] = useState(topic);
  if (open && kept !== topic) {
    setKept(topic);
  }
  const current = kept ? topics.heading(kept) : null;
  const heading = current?.title ?? "Help";
  const CurrentIcon = current?.icon;
  return (
    <FloatingPanel
      ref={panel}
      opened={open}
      onClose={closeHelp}
      exit={CLOSE_HELP}
      title={heading}
      icon={QuestionIcon}
      leading={
        CurrentIcon && (
          <>
            {topics.hasHome !== false && (
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                aria-label="Back to Help"
                onClick={() => openHelp(null)}
              >
                <ArrowLeftIcon size={16} />
              </ActionIcon>
            )}
            <CurrentIcon size={16} aria-hidden />
          </>
        )
      }
      actions={
        topics.href && (
          <Tooltip label="Open as a page" openDelay={400}>
            <ActionIcon
              component={Link}
              href={topics.href(kept)}
              variant="subtle"
              color="gray"
              size="sm"
              aria-label="Open as a page"
              onClick={closeHelp}
            >
              <ArrowsOutSimpleIcon size={16} />
            </ActionIcon>
          </Tooltip>
        )
      }
      closeLabel="Close Help"
      size="md"
      fill={fill}
      closeOnClickAway={false}
    >
      {/* Each topic fails on its own, so going back or to another one still works. */}
      <PagePart
        key={kept}
        name="Help topic"
        request={null}
        fallback={null}
        detail="none"
        missing={heading}
      >
        {current ? (
          <Stack gap="md">
            <Text size="sm" c="dimmed">
              {current.description}
            </Text>
            {children(kept)}
          </Stack>
        ) : (
          children(null)
        )}
      </PagePart>
    </FloatingPanel>
  );
}
