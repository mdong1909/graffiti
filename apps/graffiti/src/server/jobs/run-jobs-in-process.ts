import { setEmailSender } from "@graffiti/email/mailer";
import { runJob } from "@graffiti/server/jobs/run-job.ts";
import { createWorkflowJobIo } from "@graffiti/server/jobs/workflow-io.ts";

import { jobs } from "./client";

type StartedJob = {
  name: string;
  payload: unknown;
};

type SentEmail = {
  to: Array<string>;
  subject: string;
  text: string;
  replyTo: string | undefined;
  /** Each attachment's file name. */
  attachments: Array<string>;
};

/**
 * Runs each triggered job's real handler in this process, before the trigger returns, and keeps the emails it sends.
 * For tests, with `createTestDb()`: nothing is queued, so there is nothing to wait for. Jobs named in `hold` are only
 * recorded, for the ones that need storage or a signing certificate.
 */
export const runJobsInProcess = ({ hold = [] }: { hold?: Array<string> } = {}) => {
  const startedJobs: Array<StartedJob> = [];
  const sentEmails: Array<SentEmail> = [];

  const startJob = async ({ name, payload }: StartedJob) => {
    startedJobs.push({ name, payload });

    if (hold.includes(name)) {
      return;
    }

    await runJob({
      registry: jobs,
      name,
      payload,
      io: createWorkflowJobIo({
        instanceId: `test-${startedJobs.length}`,
        step: {
          do: async (_name, callback) => await callback(),
          sleep: async () => {},
        },
        startJob,
      }),
    });
  };

  jobs.setProvider({
    triggerJob: startJob,
  });

  setEmailSender(async ({ to, subject, text, replyTo, attachments = [] }) => {
    sentEmails.push({
      to: to.map(({ email }) => email),
      subject,
      text,
      replyTo: replyTo?.email,
      attachments: attachments.map(({ filename }) => filename),
    });

    return { ok: true };
  });

  return {
    startedJobs,
    emailsTo: (email: string) => sentEmails.filter(({ to }) => to.includes(email)),
  };
};
