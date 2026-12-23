import type { BadgeTone } from "@graffiti/ui/Badge";

/** What a document asks of you, or `null` when its menu is all there is. */
export type MainAction = "sign" | "approve" | "edit" | "view" | "download" | "expired";

export type SketchDocument = {
  id: string;
  title: string;
  status: string;
  tone: BadgeTone;
  sender: string;
  created: string;
  mainAction: MainAction | null;
};

/** One of every action a row can have, with drafts as common as they are in the real list. */
export const DOCUMENTS: ReadonlyArray<SketchDocument> = [
  {
    id: "lift",
    title: "Lift maintenance contract",
    status: "Pending",
    tone: "info",
    sender: "Namey McFakerson",
    created: "Dec 22, 2026",
    mainAction: "sign",
  },
  {
    id: "pool",
    title: "Pool cleaning renewal",
    status: "Draft",
    tone: "neutral",
    sender: "You",
    created: "Dec 21, 2026",
    mainAction: "edit",
  },
  {
    id: "guards",
    title: "Guardhouse services",
    status: "Pending",
    tone: "info",
    sender: "Lee Lorem",
    created: "Dec 20, 2026",
    mainAction: "approve",
  },
  {
    id: "garden",
    title: "Garden upkeep 2027",
    status: "Draft",
    tone: "neutral",
    sender: "You",
    created: "Dec 18, 2026",
    mainAction: "edit",
  },
  {
    id: "paint",
    title: "Block C repainting",
    status: "Pending",
    tone: "info",
    sender: "You",
    created: "Dec 17, 2026",
    mainAction: null,
  },
  {
    id: "insurance",
    title: "Fire insurance",
    status: "Completed",
    tone: "positive",
    sender: "Namey McFakerson",
    created: "Dec 15, 2026",
    mainAction: "download",
  },
  {
    id: "waste",
    title: "Waste collection",
    status: "Pending",
    tone: "info",
    sender: "Lee Lorem",
    created: "Dec 14, 2026",
    mainAction: "view",
  },
  {
    id: "gym",
    title: "Gym equipment lease",
    status: "Draft",
    tone: "neutral",
    sender: "You",
    created: "Dec 11, 2026",
    mainAction: "edit",
  },
  {
    id: "pump",
    title: "Water pump repair",
    status: "Pending",
    tone: "info",
    sender: "Lee Lorem",
    created: "Nov 30, 2026",
    mainAction: "expired",
  },
  {
    id: "audit",
    title: "Annual audit letter",
    status: "Completed",
    tone: "positive",
    sender: "Namey McFakerson",
    created: "Nov 24, 2026",
    mainAction: "download",
  },
];
