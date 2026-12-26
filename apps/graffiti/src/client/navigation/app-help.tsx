import { FEEDBACK_SHORTCUT_LIST } from "@graffiti/shell/feedback/client/index.ts";
import { createHelpStore, HelpPanel, OPEN_HELP } from "@graffiti/shell/help/index.ts";
import type { HelpTopics } from "@graffiti/shell/help/index.ts";
import { ShortcutList } from "@graffiti/ui/ShortcutList";
import { useShortcutKeymap } from "@graffiti/ui/shortcuts";
import type { Shortcut } from "@graffiti/ui/shortcuts";
import { SingleKeyShortcutsSwitch } from "@graffiti/ui/SingleKeyShortcutsSwitch";
import { Stack } from "@mantine/core";
import { useLocalStorage } from "@mantine/hooks";
import { KeyboardIcon } from "@phosphor-icons/react";
import { useMemo } from "react";

import { useSession } from "~/client/auth/session";
import type { Tool } from "~/tools/define";
import { SEND_FEEDBACK } from "~/tools/feedback/send-feedback";
import { getVisibleTools } from "~/tools/registry";

import { APP_PLACES } from "./app-places";
import { SEARCH } from "./app-search";

const HELP = createHelpStore<"shortcuts">();

export const openShortcuts = () => HELP.openHelp("shortcuts");

/** The keyboard shortcuts, on `?` anywhere, and the switch that turns the single letters off in this browser. */
export const AppHelp = () => {
  const { team } = useSession();

  const [isSingleKeyOn, setIsSingleKeyOn] = useLocalStorage({
    key: "single-key-shortcuts",
    defaultValue: true,
  });

  useShortcutKeymap(useMemo(() => ({ overrides: {}, singleKey: isSingleKeyOn }), [isSingleKeyOn]));

  const shortcuts = listShortcuts(getVisibleTools(team?.access ?? null));

  return (
    <HelpPanel store={HELP} topics={TOPICS}>
      {() => (
        <Stack gap="lg">
          <ShortcutList shortcuts={shortcuts} />

          <SingleKeyShortcutsSwitch
            shortcuts={shortcuts}
            on={isSingleKeyOn}
            onChange={setIsSingleKeyOn}
          />
        </Stack>
      )}
    </HelpPanel>
  );
};

/** Every shortcut someone with these tools can use, in the order Help lists them. */
export const listShortcuts = (tools: ReadonlyArray<Tool>): ReadonlyArray<Shortcut> => [
  SEARCH,
  ...[...tools, ...APP_PLACES].flatMap(({ shortcut }) => shortcut ?? []),
  SEND_FEEDBACK,
  OPEN_HELP,
  ...tools.flatMap(({ pageShortcuts }) => pageShortcuts ?? []),
  ...FEEDBACK_SHORTCUT_LIST,
];

const TOPICS: HelpTopics<"shortcuts"> = {
  heading: () => ({
    title: "Keyboard shortcuts",
    description: "Hold ? on any page to see the keys beside what they do.",
    icon: KeyboardIcon,
  }),
  isTopic: (value) => value === "shortcuts",
  shortcuts: "shortcuts",
  hasHome: false,
};
