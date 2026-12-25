import { view } from "react-fate";

import type { SentFeedback } from "../../server/fate/server";

export const SentFeedbackView = view<SentFeedback>()({
  id: true,
});
