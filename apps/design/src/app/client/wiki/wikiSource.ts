import { BookOpenTextIcon, FileTextIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

/**
 * Where a wiki reference's page lives, from its id: a Confluence page (`pages/12/`) or a
 * TechDocs page. Shared by `WikiLink` and `WikiCard`.
 */
export type WikiSource = {
  icon: Icon;
  label: string;
  /** The service the reader connects to read it, when they connect one. */
  service: "confluence" | null;
};

const CONFLUENCE: WikiSource = {
  icon: FileTextIcon,
  label: "Confluence page",
  service: "confluence",
};
const TECHDOCS: WikiSource = { icon: BookOpenTextIcon, label: "TechDocs page", service: null };

export function wikiSource(id: string): WikiSource {
  return id.startsWith("pages/") ? CONFLUENCE : TECHDOCS;
}
