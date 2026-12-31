import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { feedbackReceiptSchema } from "@graffiti/shared/feedback/feedback.ts";
import { withUnreadCount } from "@graffiti/shared/pageTitle.js";
import { attachFeedbackFile, SendFeedbackButton } from "@graffiti/shell/feedback/client/index.ts";
import type { FeedbackHost } from "@graffiti/shell/feedback/client/index.ts";
import { defineShortcut } from "@graffiti/ui/shortcuts";
import { ChatCenteredTextIcon } from "@phosphor-icons/react";
import { useMemo } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { ANYWHERE } from "~/shared/anywhere-shortcuts";

import { SentFeedbackView } from "./views";

/** The header's Feedback button and the form it opens. */
export const SendFeedback = () => {
  const fate = useFateClient();

  const host = useMemo<FeedbackHost>(
    () => ({
      app: "Graffiti",
      company: "Graffiti",
      audience: "It’s sent to the developers, with its screenshots, files and what’s sent with it.",
      sentNote: "It’s on its way to the developers.",
      send: async (report) => {
        try {
          const sent = await unwrapMutation(
            fate.mutations.feedback.send({
              input: report,
              view: SentFeedbackView,
            }),
          );

          return feedbackReceiptSchema.parse({
            ...sent,
            url: null,
          });
        } catch (error) {
          return {
            error: AppError.parseError(error).message,
          };
        }
      },
      attach: attachFeedbackFile,
      pageTitle: (title) => withUnreadCount(title, 0).replace(/ - Graffiti$/, ""),
    }),
    [fate],
  );

  return <SendFeedbackButton host={host} shortcut={SEND_FEEDBACK} />;
};

export const SEND_FEEDBACK = defineShortcut({
  id: "feedback.open",
  keys: "F",
  does: "Send feedback",
  icon: ChatCenteredTextIcon,
  group: ANYWHERE,
});
