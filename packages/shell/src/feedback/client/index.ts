/**
 * The feedback composer for any app: the header's button and the panel it opens, the ways in
 * from a section or an error screen, and the parts a board shows again (a kind's icon, a device's
 * facts, the section it's about). The app passes a `FeedbackHost`, which sends the report.
 */

export { SendFeedbackButton } from "./SendFeedbackButton.tsx";
export { HelpFeedbackButton } from "./HelpFeedbackButton.tsx";
export type { FeedbackHost } from "@graffiti/shared/feedback/client/host.ts";
export {
  attachFeedbackFile,
  sendFeedbackToServer,
} from "@graffiti/shared/feedback/client/relay.ts";
export { markSameAs } from "./draft.ts";
export { closeFeedback, openFeedback, toggleFeedback, useFeedbackComposer } from "./store.ts";
export type { FeedbackFailureReport, FeedbackOpening, FeedbackSection } from "./store.ts";
export { feedbackAnchorActions, reportFailure } from "./entryPoints.ts";
export { FEEDBACK_SHORTCUT_LIST, SEND } from "./shortcuts.ts";
export { FEEDBACK_KIND_ICONS } from "./kindIcons.ts";
export { FeedbackAboutChip } from "./FeedbackAboutChip.tsx";
export { FeedbackDeviceFacts } from "./FeedbackDeviceFacts.tsx";
export { FeedbackPageTitle } from "./FeedbackPageTitle.tsx";
export { FeedbackPageTrail } from "./FeedbackPageTrail.tsx";
