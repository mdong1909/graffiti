import { defineShortcut, defineShortcutGroup } from "@graffiti/ui/shortcuts";
import {
  ArchiveIcon,
  ArrowBendUpLeftIcon,
  EnvelopeSimpleIcon,
  TrayIcon,
} from "@phosphor-icons/react";

/** The Inbox’s keys: bound by the page, drawn on its menus and buttons, listed in Help. */
export const INBOX_SHORTCUTS = defineShortcutGroup({
  id: "inbox",
  label: "In Inbox",
  icon: TrayIcon,
  color: "orange",
  where: "place",
});

export const NEXT_ITEM = defineShortcut({
  id: "inbox.next",
  keys: "J",
  does: "Next item",
  group: INBOX_SHORTCUTS,
});

export const PREVIOUS_ITEM = defineShortcut({
  id: "inbox.previous",
  keys: "K",
  does: "Previous item",
  group: INBOX_SHORTCUTS,
});

export const ARCHIVE_ITEM = defineShortcut({
  id: "inbox.archive",
  keys: "E",
  does: "Archive",
  icon: ArchiveIcon,
  group: INBOX_SHORTCUTS,
});

export const TOGGLE_UNREAD = defineShortcut({
  id: "inbox.unread",
  keys: "U",
  does: "Mark read or unread",
  icon: EnvelopeSimpleIcon,
  group: INBOX_SHORTCUTS,
});

export const REPLY = defineShortcut({
  id: "inbox.reply",
  keys: "R",
  does: "Reply",
  icon: ArrowBendUpLeftIcon,
  group: INBOX_SHORTCUTS,
});

export const CLOSE_ITEM = defineShortcut({
  id: "inbox.close",
  keys: "Esc",
  does: "Close the open item",
  group: INBOX_SHORTCUTS,
});

export const INBOX_SHORTCUT_LIST = [
  NEXT_ITEM,
  PREVIOUS_ITEM,
  ARCHIVE_ITEM,
  TOGGLE_UNREAD,
  REPLY,
  CLOSE_ITEM,
] as const;
