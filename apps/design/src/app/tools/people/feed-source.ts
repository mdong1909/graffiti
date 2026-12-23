import { LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { HandWavingIcon } from "@phosphor-icons/react";

import { defineFeedSource } from "../feed/defineFeedSource.ts";

/** People who started at Cloudflare, from People. */
export default defineFeedSource({
  id: "people",
  label: () => "New people",
  icon: HandWavingIcon,
  color: "teal",
  group: "Company",
  offered: "both",
  read: "shared",
  service: "people",
  foldDay: { sentence: (count) => `${count} people joined ${LINE_TARGET}`, target: "the company" },
});
