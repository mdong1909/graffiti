import { ORIGINS } from "../../shared/origins.ts";

/** cfi’s repository on GitLab, whose page shows its README. */
export const CFI_REPO_URL = `${ORIGINS.gitlab}/leelorem/cfi`;

/** GitLab's host, which the tap is cloned from over SSH. */
export const GITLAB_HOST = new URL(ORIGINS.gitlab).host;

/** Installing cfi with Homebrew, then setting up its agent skill, as cfi's README gives it. */
export const CFI_INSTALL = [
  `brew tap leelorem/tap ssh://git@${GITLAB_HOST}/leelorem/homebrew-tap.git`,
  "brew trust leelorem/tap",
  "brew install leelorem/tap/cfi",
  "cfi setup all",
  "cfi doctor",
].join("\n");

/** Signing in, as the README gives it, then to Graffiti, which `all` leaves out. */
export const CFI_SIGN_IN = [
  "cfi auth login all",
  `glab auth login --hostname ${GITLAB_HOST}`,
  "cfi auth login graffiti",
].join("\n");
