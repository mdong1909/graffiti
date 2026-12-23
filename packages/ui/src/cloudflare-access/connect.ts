/**
 * Connect prompts for an app's Access services, drawn with `@graffiti/ui`: one panel per page
 * listing everything its prompts need, behind one Connect. `createConnectUI` makes them for an
 * app's registry; the rest are the plain pieces it draws, for an app's own panels and demos.
 */
export { createConnectUI } from "./connect/createConnectUI.tsx";
export type {
  AccessConnect,
  ConnectAccounts,
  ConnectAllRun,
  ConnectAllState,
  ConnectLook,
  ConnectPromptSlot,
  ConnectServices,
  ConnectSetup,
  ConnectState,
  PagePromptNeeds,
} from "./connect/createConnectUI.tsx";
export { ConnectPanel } from "./connect/ConnectPanel.tsx";
export type { ConnectPanelItem } from "./connect/ConnectPanel.tsx";
export { ConnectLine } from "./connect/ConnectLine.tsx";
export { ConnectAboveLine } from "./connect/ConnectAboveLine.tsx";
export { WholePageConnect, useWholePageConnect } from "./connect/WholePageConnect.tsx";
export {
  ANCHOR_KEY,
  createConnectPrompts,
} from "@graffiti/shared/cloudflare-access/connect/prompts.ts";
export type {
  ConnectPrompts,
  ConnectPromptsSnapshot,
} from "@graffiti/shared/cloudflare-access/connect/prompts.ts";
