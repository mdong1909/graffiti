import type { GitHost } from "@graffiti/shared/git/repository.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { ArchiveIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { siGithub, siGitlab } from "simple-icons";

import { Mark } from "../../Mark.tsx";
import type { MarkSize } from "../../Mark.tsx";
import { simpleIcon } from "../../simpleIcon.tsx";

/** Each host's name, mark, and color. */
export const GIT_HOSTS: Readonly<
  Record<GitHost, { name: string; icon: Icon; color: ToolColor | "gray" }>
> = {
  github: { name: "GitHub", icon: simpleIcon(siGithub), color: "gray" },
  gitlab: { name: "GitLab", icon: simpleIcon(siGitlab), color: "orange" },
  artifacts: {
    name: "Artifacts",
    icon: ArchiveIcon,
    color: "orange",
  },
};

/**
 * A repository's host as a `Mark`, leading a repository's row or a project's facts.
 */
export function GitHostMark({ host, size = "sm" }: { host: GitHost; size?: MarkSize | undefined }) {
  const look = GIT_HOSTS[host];
  return <Mark color={look.color} icon={look.icon} size={size} label={look.name} />;
}
