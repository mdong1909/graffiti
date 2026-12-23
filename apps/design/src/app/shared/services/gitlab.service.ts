import { defineService } from "./define.ts";

export default defineService({
  id: "gitlab",
  name: "GitLab",
  icon: { phosphor: "GitlabLogoIcon" },
  color: "orange",
  order: 120,
  description: "The company’s GitLab: projects, merge requests, reviews, and pipelines.",
  origin: "https://gitlab.example.com",
  permissions: "per-user",
  reach: {
    kind: "connection",
    connectPrompt: "Connect GitLab to see your merge requests, reviews, and pipelines.",
    unlocks: "Merge requests, reviews, and pipelines",
    env: {
      GITLAB_CLIENT_ID:
        "A GitLab OAuth application on gitlab.example.com (scope read_api). Its callback URL is /api/connect/gitlab/callback.",
      GITLAB_CLIENT_SECRET: "The same application’s secret.",
      GITLAB_TOKEN: "Dev only: the developer’s glab token, used when there’s no application.",
    },
    devToken: {
      env: "GITLAB_TOKEN",
      command: ["glab", "config", "get", "token", "--host", "gitlab.example.com"],
      unlessSet: ["GITLAB_TOKEN", "GITLAB_CLIENT_ID"],
    },
  },
  requires: {
    production: {
      env: [["GITLAB_CLIENT_ID", "GITLAB_CLIENT_SECRET"]],
      reason: "Needs a GitLab OAuth application registered for Graffiti.",
    },
    local: {
      env: [["GITLAB_CLIENT_ID", "GITLAB_CLIENT_SECRET"], ["GITLAB_TOKEN"]],
      reason: "Needs glab signed in to gitlab.example.com, or a GitLab OAuth application.",
    },
  },
  reads: "Your merge requests, reviews, pipelines, and to-do list",
  kept: { shortest: "short", longest: "standard" },
  production: {
    state: "blocked",
    note: "No Access application covers gitlab.example.com, so it takes GitLab’s own OAuth.",
  },
  local: { state: "works", note: "With the developer’s glab token." },
});
