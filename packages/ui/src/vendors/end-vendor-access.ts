import type { ActionConfirmation } from "../actions.ts";

/** What someone is asked before a vendor's people lose their access, wherever they end it from. */
export const confirmEndVendorAccess = (
  vendorName: string,
  onConfirm: ActionConfirmation["onConfirm"],
): ActionConfirmation => ({
  title: `End access for ${vendorName}?`,
  body: `Everyone from ${vendorName} is signed out at once, invites stop working, and they come off every project and stop seeing every issue. What they wrote and uploaded stays.`,
  action: "End access",
  loadingLabel: "Ending…",
  onConfirm,
});
