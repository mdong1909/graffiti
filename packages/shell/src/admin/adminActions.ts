import { settleFateAction } from "@graffiti/client/fate/useFateAction.ts";
import type { FateAction } from "@graffiti/client/fate/useFateAction.ts";

import type { SettingsActions } from "./types.ts";

/**
 * `SettingsPanel`'s `actions` from the app's `admin.*` actions, each answered with the page's
 * record: `settingsActions({ change: fate.actions.admin.changeSetting.with(View), … })`.
 */
export function settingsActions(actions: {
  [Name in keyof SettingsActions]: FateAction<{
    input: Parameters<SettingsActions[Name]>[0];
  }>;
}): SettingsActions {
  return {
    change: (input) =>
      settleFateAction(actions.change, { input }, "Couldn’t save the setting. Try again."),
    reset: (input) =>
      settleFateAction(actions.reset, { input }, "Couldn’t reset the setting. Try again."),
    propose: (input) =>
      settleFateAction(actions.propose, { input }, "Couldn’t submit the proposal. Try again."),
    approve: (input) =>
      settleFateAction(actions.approve, { input }, "Couldn’t approve the proposal. Try again."),
    reject: (input) =>
      settleFateAction(actions.reject, { input }, "Couldn’t reject the proposal. Try again."),
  };
}

/**
 * `JobList`'s `onHold` and `onRelease` from the app's `admin.holdJob` and `admin.resumeJob`:
 * `jobActions({ hold: fate.actions.admin.holdJob.with(View), … })`.
 */
export function jobActions<Job extends string>(actions: {
  hold: FateAction<{ input: { job: Job; reason: string } }>;
  resume: FateAction<{ input: { job: Job } }>;
}) {
  return {
    onHold: (job: Job, reason: string) =>
      settleFateAction(
        actions.hold,
        { input: { job, reason } },
        "Couldn’t hold the job. Try again.",
      ),
    onRelease: (job: Job) =>
      settleFateAction(actions.resume, { input: { job } }, "Couldn’t resume the job. Try again."),
  };
}
