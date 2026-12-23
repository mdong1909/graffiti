import { useSettingsPanel } from "./context.ts";

/** An admin named in a setting's history or a proposal, drawn the app's way. */
export function Person({ email }: { email: string }) {
  const { person } = useSettingsPanel();
  return person ? person(email) : <span>{email}</span>;
}
