import { FEEDBACK_SHORTCUT_LIST } from "@graffiti/shell/feedback/client/index.ts";
import { OPEN_HELP } from "@graffiti/shell/help/index.ts";
import { EQUIPMENT_SHORTCUTS } from "@graffiti/ui/equipment/shortcuts";
import { FILE_SHORTCUTS } from "@graffiti/ui/files/shortcuts";
import { ISSUE_SHORTCUTS } from "@graffiti/ui/issues/shortcuts";
import { defineShortcut, defineShortcutGroup } from "@graffiti/ui/shortcuts";
import type { Shortcut } from "@graffiti/ui/shortcuts";
import { FIELD_EDITOR_SHORTCUTS } from "@graffiti/ui/signing/shortcuts";
import { SKETCH_SHORTCUTS } from "@graffiti/ui/sketches/shortcuts";
import {
  BookmarkSimpleIcon,
  GraphIcon,
  HouseIcon,
  ChatCenteredTextIcon,
  MagnifyingGlassIcon,
  TrayIcon,
} from "@phosphor-icons/react";

import { CLOSE_SKETCH_COMMENTS } from "../tools/conversations/shortcuts.ts";
import { INBOX_SHORTCUT_LIST } from "../tools/inbox/shortcuts.ts";
import { CONCEPTS } from "./concepts.ts";

/**
 * Graffiti’s keyboard shortcuts, declared once. Each is bound where it works (`useShortcut`), and
 * Help’s Keyboard shortcuts and its search list `GRAFFITI_SHORTCUTS`, so the list can’t drift
 * from what the keys do. A tool declares its own beside it (`src/tools/inbox/shortcuts.ts`) and
 * adds them here.
 */

export const ANYWHERE = defineShortcutGroup({
  id: "anywhere",
  label: "Anywhere",
  icon: CONCEPTS.shortcuts.icon,
  color: CONCEPTS.shortcuts.color,
  where: "anywhere",
});

export const SEARCH = defineShortcut({
  id: "search",
  keys: ["mod+K", "/"],
  does: "Search",
  icon: MagnifyingGlassIcon,
  group: ANYWHERE,
});

/** Bound with `inText`, as tapping ⌘ alone types nothing. */
export const SEARCH_TAP = defineShortcut({
  id: "search.tap",
  keys: "mod mod",
  does: "Search (tap twice)",
  icon: MagnifyingGlassIcon,
  group: ANYWHERE,
});

export const BOOKMARK = defineShortcut({
  id: "bookmark",
  keys: "B",
  does: "Bookmark this page, or pin its tool",
  icon: BookmarkSimpleIcon,
  group: ANYWHERE,
});

export const SEND_FEEDBACK = defineShortcut({
  id: "feedback.open",
  keys: "mod+F",
  does: "Send feedback",
  icon: ChatCenteredTextIcon,
  group: ANYWHERE,
});

export const GO_HOME = defineShortcut({
  id: "go.home",
  keys: "G H",
  does: "Go home",
  icon: HouseIcon,
  group: ANYWHERE,
});

export const GO_INBOX = defineShortcut({
  id: "go.inbox",
  keys: "G I",
  does: "Go to Inbox",
  icon: TrayIcon,
  group: ANYWHERE,
});

const IN_SEARCH = defineShortcutGroup({
  id: "search-box",
  label: "In search",
  icon: CONCEPTS.search.icon,
  color: CONCEPTS.search.color,
  where: "field",
});

const IN_THE_WIKI = defineShortcutGroup({
  id: "wiki",
  label: "In the wiki",
  icon: CONCEPTS.wiki.icon,
  color: CONCEPTS.wiki.color,
  where: "place",
});

export const TOGGLE_CONTENTS = defineShortcut({
  id: "wiki.contents",
  keys: "[",
  does: "Hide or show contents",
  group: IN_THE_WIKI,
});

const EDITING_PROFILE = defineShortcutGroup({
  id: "profile-editor",
  label: "Editing a profile or team",
  icon: CONCEPTS.person.icon,
  color: CONCEPTS.person.color,
  where: "place",
});

export const STOP_EDITING = defineShortcut({
  id: "profile.stop-editing",
  keys: "Esc",
  does: "Save and stop editing",
  group: EDITING_PROFILE,
});

const CUSTOMIZING_SIDEBAR = defineShortcutGroup({
  id: "sidebar-customize",
  label: "Customizing the sidebar",
  icon: CONCEPTS.customize.icon,
  color: CONCEPTS.customize.color,
  where: "place",
});

export const FINISH_CUSTOMIZING = defineShortcut({
  id: "sidebar.finish-customizing",
  keys: "Esc",
  does: "Finish customizing",
  group: CUSTOMIZING_SIDEBAR,
});

const CUSTOMIZING_HOME = defineShortcutGroup({
  id: "home-customize",
  label: "Customizing the homepage",
  icon: CONCEPTS.customize.icon,
  color: CONCEPTS.customize.color,
  where: "place",
});

export const FINISH_CUSTOMIZING_HOME = defineShortcut({
  id: "home.finish-customizing",
  keys: "Esc",
  does: "Finish customizing",
  group: CUSTOMIZING_HOME,
});

const PLANNING_A_TIME = defineShortcutGroup({
  id: "availability-planning",
  label: "Planning a time",
  icon: CONCEPTS.availability.icon,
  color: CONCEPTS.availability.color,
  where: "place",
});

export const FINISH_PLANNING = defineShortcut({
  id: "availability.finish-planning",
  keys: "Esc",
  does: "Stop planning",
  group: PLANNING_A_TIME,
});

const IN_THE_EDITOR = defineShortcutGroup({
  id: "editor",
  label: "In the editor",
  icon: CONCEPTS.writing.icon,
  color: CONCEPTS.writing.color,
  where: "field",
});

const ON_A_DIAGRAM = defineShortcutGroup({
  id: "diagram",
  label: "On a diagram",
  icon: GraphIcon,
  color: "blue",
  where: "field",
});

/** Keys a field handles itself: listed in Help, never bound here. */
const SEARCH_BOX_KEYS: ReadonlyArray<Shortcut> = [
  defineShortcut({
    id: "search-box.move",
    keys: ["↑", "↓"],
    does: "Move between results",
    group: IN_SEARCH,
  }),
  defineShortcut({
    id: "search-box.tools",
    keys: ["←", "→"],
    does: "Move between tools before typing",
    group: IN_SEARCH,
  }),
  defineShortcut({ id: "search-box.open", keys: "Enter", does: "Open", group: IN_SEARCH }),
  defineShortcut({ id: "search-box.close", keys: "Esc", does: "Close", group: IN_SEARCH }),
];

const EDITOR_KEYS: ReadonlyArray<Shortcut> = [
  defineShortcut({ id: "editor.block", keys: "/", does: "Insert a block", group: IN_THE_EDITOR }),
  defineShortcut({
    id: "editor.reference",
    keys: "@",
    does: "Insert a reference",
    group: IN_THE_EDITOR,
  }),
  defineShortcut({ id: "editor.person", keys: "~", does: "Mention someone", group: IN_THE_EDITOR }),
  defineShortcut({ id: "editor.team", keys: "+", does: "Mention a team", group: IN_THE_EDITOR }),
  defineShortcut({
    id: "editor.emoji",
    keys: ":",
    does: "Insert an emoji or an icon",
    group: IN_THE_EDITOR,
  }),
  defineShortcut({ id: "editor.bold", keys: "mod+B", does: "Bold", group: IN_THE_EDITOR }),
  defineShortcut({ id: "editor.italic", keys: "mod+I", does: "Italic", group: IN_THE_EDITOR }),
  defineShortcut({ id: "editor.code", keys: "mod+E", does: "Code", group: IN_THE_EDITOR }),
  defineShortcut({
    id: "editor.link",
    keys: "mod+K",
    does: "Link selected text",
    group: IN_THE_EDITOR,
  }),
  defineShortcut({ id: "editor.undo", keys: "mod+Z", does: "Undo", group: IN_THE_EDITOR }),
  defineShortcut({ id: "editor.redo", keys: "mod+shift+Z", does: "Redo", group: IN_THE_EDITOR }),
  defineShortcut({
    id: "editor.send",
    keys: "mod+Enter",
    does: "Send (when available)",
    group: IN_THE_EDITOR,
  }),
];

const DIAGRAM_KEYS: ReadonlyArray<Shortcut> = [
  defineShortcut({
    id: "diagram.zoom",
    keys: ["+", "-"],
    does: "Zoom in or out",
    group: ON_A_DIAGRAM,
  }),
  defineShortcut({
    id: "diagram.actual-size",
    keys: "0",
    does: "Actual size",
    group: ON_A_DIAGRAM,
  }),
  defineShortcut({
    id: "diagram.pan",
    keys: ["↑", "↓", "←", "→"],
    does: "Pan",
    group: ON_A_DIAGRAM,
  }),
];

/** Every shortcut in Graffiti, in the order Help lists them. */
export const GRAFFITI_SHORTCUTS: ReadonlyArray<Shortcut> = [
  SEARCH,
  SEARCH_TAP,
  BOOKMARK,
  SEND_FEEDBACK,
  OPEN_HELP,
  GO_HOME,
  GO_INBOX,
  ...SEARCH_BOX_KEYS,
  ...INBOX_SHORTCUT_LIST,
  ...ISSUE_SHORTCUTS,
  ...FILE_SHORTCUTS,
  ...FIELD_EDITOR_SHORTCUTS,
  ...EQUIPMENT_SHORTCUTS,
  ...FEEDBACK_SHORTCUT_LIST,
  TOGGLE_CONTENTS,
  STOP_EDITING,
  FINISH_CUSTOMIZING,
  FINISH_CUSTOMIZING_HOME,
  FINISH_PLANNING,
  ...EDITOR_KEYS,
  ...DIAGRAM_KEYS,
  ...SKETCH_SHORTCUTS,
  CLOSE_SKETCH_COMMENTS,
];
