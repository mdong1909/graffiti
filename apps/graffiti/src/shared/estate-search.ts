import { z } from "zod";

import type { ZFoundFilesSchema } from "../tools/files/search-results";

export const tools = ["Files", "Issues", "Equipment", "Vendors", "Tenders", "Map"] as const;
type SearchTool = (typeof tools)[number];
export const pageSize = 20;
export const ZSearchArgsSchema = z.object({
  query: z.string().trim().min(1).max(1024),
  tool: z.enum(tools).optional(),
  page: z.number().int().min(1).max(100_000).optional(),
});
export type SearchArgs = z.infer<typeof ZSearchArgsSchema>;
export type Hit = {
  id: string;
  title: string;
  subtitle: string;
  group: SearchTool;
  href: string;
  status?: z.infer<typeof ZFoundFilesSchema>[number]["status"];
  isPhoto?: boolean;
};
export const resultsPath = (query: string) =>
  "/search?" + new URLSearchParams({ q: query }).toString();
