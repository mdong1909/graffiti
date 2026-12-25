import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { feedbackReceiptSchema } from "@graffiti/shared/feedback/feedback.ts";
import { attachFeedbackFile, SendFeedbackButton } from "@graffiti/shell/feedback/client/index.ts";
import type { FeedbackHost } from "@graffiti/shell/feedback/client/index.ts";
import { defineShortcut, defineShortcutGroup } from "@graffiti/ui/shortcuts";
import { ChatCenteredTextIcon, KeyboardIcon } from "@phosphor-icons/react";
import { useMemo } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import { SentFeedbackView } from "./views";

/** The header's Feedback button and the form it opens, on F anywhere. */
export const SendFeedback = () => {
  const fate = useFateClient();

  const host = useMemo<FeedbackHost>(
    () => ({
      app: "Graffiti",
      company: "Graffiti",
      audience:
        "It’s emailed to the person who runs Graffiti, with its screenshots, files and what’s sent with it.",
      sentNote: "It’s on its way to the person who runs Graffiti, who can reply to you by email.",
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
      pageTitle: (title) => title.replace(/ - Graffiti$/, ""),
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
  group: defineShortcutGroup({
    id: "anywhere",
    label: "Anywhere",
    icon: KeyboardIcon,
    color: "blue",
    where: "anywhere",
  }),
});
