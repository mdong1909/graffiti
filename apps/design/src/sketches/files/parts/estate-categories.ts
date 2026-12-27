import type { Category } from "@graffiti/ui/files/CategoryDialog";

export const ESTATE_CATEGORIES: ReadonlyArray<Category> = [
  {
    id: "building-repairs",
    name: "Building repairs",
    description: "Small repairs to the building, such as leaks, doors and tiles",
  },
  {
    id: "cleaning",
    name: "Cleaning",
    description: "Contracts, quotations, invoices and reports for cleaning the estate",
  },
  {
    id: "finance",
    name: "Finance",
    filingRules: ["Monthly consolidated supplier invoices with supporting bills"],
    description: "Monthly financial statements, payment listings, budgets and audits",
  },
  {
    id: "fire-safety",
    name: "Fire safety",
    description: "Fire alarms, extinguishers and fire safety",
  },
  {
    id: "insurance",
    name: "Insurance",
    description: "The estate’s insurance policies, certificates and claims",
  },
  {
    id: "landscaping",
    name: "Landscaping",
    description: "Gardening and landscaping",
  },
  {
    id: "lifts",
    name: "Lifts",
    description: "Lift maintenance and repair",
  },
  {
    id: "managing-agent",
    name: "Managing agent",
    description: "The managing agent's appointment, contract and fees",
  },
  {
    id: "meeting",
    name: "Meeting",
    description: "The notice, agenda or minutes of a council meeting or general meeting",
  },
  {
    id: "pest-control",
    name: "Pest control",
    description: "Contracts, quotations, invoices and reports for pest control",
  },
  {
    id: "security",
    name: "Security",
    description: "Security guards and systems",
  },
];
