import { PEOPLE, VIEWER } from "./people";
import type { Setting } from "./settings";

export const ACCOUNT = {
  name: VIEWER,
  email: PEOPLE.find(({ name }) => name === VIEWER)?.email ?? "",
  passwordChangedAt: new Date("2026-08-14T09:00:00+08:00"),
  passkeys: ["MacBook Air", "iPhone"],
  sessionCount: 3,
  linkedAccounts: ["Google"],
};

export const ACCOUNT_TEAMS = [
  { name: "Example Court", role: "Admin" },
  { name: "Sample Gardens", role: "Agent" },
];

export const NAME_SETTING: Setting = {
  key: "fullName",
  label: "Full name",
  description: "As it appears on what you send and sign.",
  kind: "text",
  placeholder: "Full name",
  empty: "No name",
  initial: ACCOUNT.name,
  standard: null,
};
