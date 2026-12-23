import type { FeedbackKind } from "@graffiti/shared/feedback/feedback.ts";
import { BugIcon, HandsClappingIcon, LightbulbIcon, QuestionIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

/** Each kind's icon, for its chip, badge, and rows. */
export const FEEDBACK_KIND_ICONS: Record<FeedbackKind, Icon> = {
  bug: BugIcon,
  idea: LightbulbIcon,
  question: QuestionIcon,
  praise: HandsClappingIcon,
};
