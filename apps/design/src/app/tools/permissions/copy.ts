import { fbs } from "fbtee";

/**
 * Copy the Permissions tool shows in more than one file, written once so it reads, and is
 * translated, the same everywhere.
 */

/** The tool's name, in the sidebar and its page's tab title. */
export const PERMISSIONS = () =>
  fbs(
    "Permissions",
    "Name of the Permissions tool, where people request and approve access, in the sidebar and its tab title",
  );
