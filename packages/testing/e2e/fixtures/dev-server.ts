import { readFileSync } from 'node:fs';
import path from 'node:path';

// Override when port 3000 already serves another checkout: `reuseExistingServer` would test that one.
export const E2E_PORT = Number(process.env.E2E_PORT ?? 3000);
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;

// Local Postgres from `docker/development/compose.yml`.
export const E2E_DEFAULT_DATABASE_URL = 'postgres://documenso:password@127.0.0.1:54320/documenso';

export const APP_DIR = path.join(__dirname, '../../../../apps/graffiti');

// `vp dev` writes the token when it starts, so read it per call, not at import time.
const readDevTriggerToken = () => {
  return readFileSync(path.join(APP_DIR, '.void/dev-trigger-token'), 'utf8').trim();
};

type TriggerScheduledOptions = {
  cron: string;
  scheduledTime?: number;
};

/**
 * Runs the jobs that export `cron` once, on the dev server, and resolves when they finish.
 * `cron` must match an expression a job exports exactly, or the server answers 404.
 */
export const triggerScheduled = async ({ cron, scheduledTime = Date.now() }: TriggerScheduledOptions) => {
  const response = await fetch(`${E2E_BASE_URL}/__void/scheduled`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-void-dev-trigger': readDevTriggerToken(),
    },
    body: JSON.stringify({ cron, scheduledTime }),
  });

  if (!response.ok) {
    throw new Error(`Cron "${cron}" failed with ${response.status}: ${await response.text()}`);
  }
};
