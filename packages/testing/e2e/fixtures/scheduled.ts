import { readDevTriggerToken } from "./dev-inbox";
import { E2E_BASE_URL } from "./dev-server";

/**
 * Runs the cron jobs whose schedule is exactly `cron`, as Cloudflare would at that time.
 */
export const triggerScheduled = async ({ cron }: { cron: string }) => {
  const response = await fetch(`${E2E_BASE_URL}/__void/scheduled`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-void-dev-trigger": readDevTriggerToken(),
    },
    body: JSON.stringify({
      cron,
      scheduledTime: Date.now(),
    }),
  });

  if (!response.ok) {
    throw new Error(`Triggering ${cron} failed with ${response.status}: ${await response.text()}`);
  }
};
