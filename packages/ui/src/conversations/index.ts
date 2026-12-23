/**
 * Conversations in the browser: `ConversationThread` for one conversation, read through the
 * app's fate root, under one `ConversationsProvider` holding the app's slots and views. The views
 * (`createConversationViews`) are what the app's request and mutations select.
 */
export { CommentAnchor } from "./CommentAnchor.tsx";
export type { CommentAnchorState } from "./CommentAnchor.tsx";
export { CommentAnchorMarker } from "./CommentAnchorMarker.tsx";
export { CommentCard } from "./CommentCard.tsx";
export { CommentMargin } from "./CommentMargin.tsx";
export { CommentMarginGroup } from "./CommentMarginGroup.tsx";
export { CommentMarginBlock } from "./CommentMarginBlock.tsx";
export type { CommentMarginNote } from "./CommentMarginBlock.tsx";
export { CommentMarginText } from "./CommentMarginText.tsx";
export type { CommentPassage, CommentSelectionAction } from "./CommentMarginText.tsx";
export { useConversationPassages } from "./useConversationPassages.tsx";
export type {
  ConversationPassageOptions,
  ConversationPassages,
} from "./useConversationPassages.tsx";
export { findQuote, quoteOf } from "@graffiti/client/conversations/textQuote.ts";
export type { TextQuote } from "@graffiti/shared/conversations/conversations.ts";
export { CommentComposer } from "./CommentComposer.tsx";
export { CommentThread } from "./CommentThread.tsx";
export { ConversationSettings } from "./ConversationSettings.tsx";
export type { ConversationSettingsState } from "./ConversationSettings.tsx";
export { ConversationSkeleton } from "./ConversationSkeleton.tsx";
export { ConversationPreview } from "./ConversationPreview.tsx";
export type {
  ConversationPreviewComment,
  ConversationPreviewState,
} from "./ConversationPreview.tsx";
export { ConversationThread } from "./ConversationThread.tsx";
export type { ConversationFrame, ConversationThreadProps } from "./ConversationThread.tsx";
export { ConversationsProvider } from "./ConversationsProvider.tsx";
export type {
  CommentMarker,
  CommentMarkerSource,
  ConversationDensity,
} from "@graffiti/client/conversations/look.ts";
export { ProposalCard } from "./ProposalCard.tsx";
export type { ProposalDecision } from "./ProposalCard.tsx";
export { ReportCommentModal } from "./ReportCommentModal.tsx";
export { pendingComment } from "@graffiti/client/conversations/pending.ts";
export type {
  ChoosePeopleProps,
  CommentEditorProps,
  CommentPerson,
  ConversationActions,
  ConversationGrantee,
  ConversationChange,
  ConversationSlots,
  PendingComment,
} from "@graffiti/client/conversations/slots.ts";
export {
  useConversationSlots,
  useConversationViews,
} from "@graffiti/client/conversations/slots.ts";
export {
  audienceMeaning,
  privateAudience,
  chosenSummary,
  closedLine,
  closedReason,
  composerShows,
  foldLabel,
  foldedReplies,
} from "@graffiti/client/conversations/thread.ts";
export type {
  ConversationClosedReason,
  ConversationNouns,
} from "@graffiti/client/conversations/thread.ts";
export {
  ConversationCountView,
  DEFAULT_CONVERSATION_VIEWS,
  createConversationViews,
} from "@graffiti/client/conversations/views.ts";
export type {
  ConversationPersonSelection,
  ConversationViews,
} from "@graffiti/client/conversations/views.ts";
