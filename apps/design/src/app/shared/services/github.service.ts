import { defineService } from "./define.ts";

export default defineService({
  id: "github",
  name: "GitHub",
  icon: { phosphor: "GithubLogoIcon" },
  color: "green",
  order: 110,
  description: "Public GitHub: the company’s open-source repositories and people’s contributions.",
  origin: "https://github.com",
  permissions: "per-user",
  reach: {
    kind: "connection",
    connectPrompt: "Connect GitHub to show your contribution graph on your profile.",
    unlocks: "Contribution graph on your profile",
    env: {
      GITHUB_APP_ID:
        "The GitHub App installed on the company’s org, which Graffiti reads public GitHub as.",
      GITHUB_APP_PRIVATE_KEY: "The same App’s private key (the PEM GitHub downloads).",
      GITHUB_APP_INSTALLATION_ID: "The App’s installation on the company’s org.",
      GITHUB_CLIENT_ID:
        "The same App’s client id, for people connecting GitHub. Its callback URL is /api/connect/github/callback.",
      GITHUB_CLIENT_SECRET: "The same App’s client secret.",
      GITHUB_TOKEN: "Dev only: the developer’s `gh auth token`, used when there’s no App.",
    },
    devToken: {
      env: "GITHUB_TOKEN",
      command: ["gh", "auth", "token"],
      unlessSet: ["GITHUB_TOKEN", "GITHUB_APP_ID"],
    },
  },
  status: { components: ["GitHub"], calls: "https://api.github.com" },
  coverage: {
    search:
      "Possible and cheap: the company’s public repositories through Graffiti’s GitHub App (`search/repositories` with `org:acme`). It belongs in Code’s search beside GitLab’s projects, which the Code tool’s owners are building.",
  },
  requires: {
    production: {
      env: [["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"]],
      reason: "Needs the client ID and secret of Graffiti’s GitHub App.",
    },
    local: {
      env: [["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"], ["GITHUB_TOKEN"]],
      reason: "Needs gh signed in, or the client ID and secret of Graffiti’s GitHub App.",
    },
  },
  reads: "Public repositories and the contributions on your profile",
  kept: { shortest: "standard", longest: "long" },
  production: {
    state: "works",
    note: "Reads as Graffiti’s GitHub App; people connect their own account for their profile.",
  },
  local: { state: "works", note: "With the developer’s gh token." },
});
