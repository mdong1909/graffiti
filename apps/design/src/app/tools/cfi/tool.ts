import { TerminalWindowIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";
import { CFI_REPO_URL } from "./links.ts";

export default defineTool({
  name: () => "cfi",
  description: () => "Use Graffiti from your coding agent or terminal.",
  href: "/cfi",
  icon: TerminalWindowIcon,
  category: "knowledge",
  services: [],
  color: "indigo",
  // Until cfi's next release ships its Graffiti commands: the page says so, and the header's
  // terminal button and the phone menu's command stay hidden. Delete this when it ships.
  comingSoon: {
    pitch: () => "Look up anything Graffiti knows from your terminal or coding agent.",
    link: { url: CFI_REPO_URL, label: () => "cfi on GitLab" },
  },
  keywords: ["cli", "command line", "terminal", "agent", "claude", "codex", "skill", "json"],
});
