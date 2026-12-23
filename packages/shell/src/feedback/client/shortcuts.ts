import { defineShortcut, defineShortcutGroup } from "@graffiti/ui/shortcuts";
import {
  CropIcon,
  EyeSlashIcon,
  HighlighterIcon,
  ChatCenteredTextIcon,
  PaperPlaneTiltIcon,
  SquareIcon,
} from "@phosphor-icons/react";

/** The composer's keys: bound by `FeedbackComposer`, listed in Help. */
const IN_FEEDBACK = defineShortcutGroup({
  id: "feedback",
  label: "In feedback",
  icon: ChatCenteredTextIcon,
  color: "orange",
  where: "place",
});

export const SEND = defineShortcut({
  id: "feedback.send",
  keys: "mod+Enter",
  does: "Send feedback",
  icon: PaperPlaneTiltIcon,
  group: IN_FEEDBACK,
});

/** Left out of `GRAFFITI_SHORTCUTS`, like a dialog's own Esc. */
export const CLOSE_FEEDBACK = defineShortcut({
  id: "feedback.close",
  keys: "Esc",
  does: "Close and keep the draft",
  group: IN_FEEDBACK,
});

/** Left out of `GRAFFITI_SHORTCUTS`, like a dialog's own Esc. */
export const CANCEL_POINTING = defineShortcut({
  id: "feedback.point.cancel",
  keys: "Esc",
  does: "Stop pointing",
  group: IN_FEEDBACK,
});

/**
 * The markup editor's tools. It's a dialog, which owns every key while it's open, so its
 * single letters never reach the page's (B still bookmarks everywhere else); `field` keeps the
 * clash check from counting them against those.
 */
const MARKING_UP = defineShortcutGroup({
  id: "feedback-markup",
  label: "Marking up a screenshot",
  icon: HighlighterIcon,
  color: "red",
  where: "field",
});

export const CROP = defineShortcut({
  id: "feedback.markup.crop",
  keys: "C",
  does: "Crop",
  icon: CropIcon,
  group: MARKING_UP,
});

export const BOX = defineShortcut({
  id: "feedback.markup.box",
  keys: "B",
  does: "Box",
  icon: SquareIcon,
  group: MARKING_UP,
});

export const HIGHLIGHT = defineShortcut({
  id: "feedback.markup.highlight",
  keys: "H",
  does: "Highlight",
  icon: HighlighterIcon,
  group: MARKING_UP,
});

export const REDACT = defineShortcut({
  id: "feedback.markup.redact",
  keys: "R",
  does: "Redact",
  icon: EyeSlashIcon,
  group: MARKING_UP,
});

export const UNDO_MARK = defineShortcut({
  id: "feedback.markup.undo",
  keys: "mod+Z",
  does: "Undo",
  group: MARKING_UP,
});

export const REDO_MARK = defineShortcut({
  id: "feedback.markup.redo",
  keys: "mod+shift+Z",
  does: "Redo",
  group: MARKING_UP,
});

export const FEEDBACK_SHORTCUT_LIST = [SEND, CROP, BOX, HIGHLIGHT, REDACT, UNDO_MARK, REDO_MARK];
