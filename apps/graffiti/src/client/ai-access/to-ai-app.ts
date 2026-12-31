import type { AiApp } from "@graffiti/ui/ai-apps/AiAppRow";

type Connection = {
  id: string;
  personName: string | null;
  appName: string;
  approvedAt: string;
  lastUsedAt: string | null;
};

export const toAiApp = (
  { id, personName, appName, approvedAt, lastUsedAt }: Connection,
  { withPerson }: { withPerson: boolean },
): AiApp => ({
  id,
  name: appName,
  person: withPerson ? (personName ?? "Someone") : undefined,
  approvedAt: Date.parse(approvedAt),
  lastUsedAt: lastUsedAt === null ? null : Date.parse(lastUsedAt),
});
