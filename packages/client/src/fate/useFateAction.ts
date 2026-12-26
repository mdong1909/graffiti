import { fbs } from "fbtee";
import { useCallback, useEffect, useRef } from "react";

import { usePendingAction } from "../loading/usePendingAction.ts";
import type { PendingActionRepeat } from "../loading/usePendingAction.ts";
import { refusedInput } from "./refusedInput.ts";

/**
 * What a fate action resolves to: its record, or why it was refused. An action of the app's own
 * may resolve to null when there was nothing to send.
 */
export type FateActionOutcome = { error?: Error | undefined; result?: unknown } | null;

/** The record in an outcome that worked. */
type FateActionRecord<Outcome> = Extract<
  Outcome,
  { error?: undefined; result?: unknown }
>["result"];

/**
 * An action as fate makes it (`fate.actions.wall.post`), and as React's `useActionState` takes
 * it: the previous state, which nothing here reads, then what to do.
 */
export type FateAction<Payload, Outcome = FateActionOutcome> = (
  previous: null,
  payload: Payload,
) => Promise<Outcome>;

/** What `run` takes: everything the action does but fate's `reset`, which `clearError` does. */
type FateActionInput<Payload> = Exclude<Payload, "reset">;

/** What any write says when it was made offline, so nothing was sent. */
const offlineFailure = () =>
  fbs(
    "You’re offline. Try again when you’re back online.",
    "Error beside a button whose change couldn't be saved because the browser is offline",
  ).toString();

/** The statuses fate throws whose message is written for the person: refused, or out of date. */
const SPOKEN_STATUSES: ReadonlySet<unknown> = new Set([401, 403, 503]);

/** A refusal's own words, or `failure` when it has none: a proxy in the way answers with a page. */
function refusalWords({ message }: Error, failure: string): string {
  return message === "" || message.trimStart().startsWith("<") ? failure : message;
}

/**
 * What to show for an error fate threw rather than returned: the server's own words when it
 * refused, and `failure` for everything else (the network, a crash).
 */
function thrownMessage(error: unknown, failure: string): string {
  return error instanceof Error && "status" in error && SPOKEN_STATUSES.has(error.status)
    ? refusalWords(error, failure)
    : failure;
}

/** Runs an action to its end: what it resolved to, and what to show when it didn't work. */
async function attempt<Payload, Outcome extends FateActionOutcome>(
  action: FateAction<Payload, Outcome>,
  payload: Payload,
  failure: string,
): Promise<{ outcome: Outcome | null; problem: string | null }> {
  // Asked before it's sent: one that lost its connection on the way may have been made.
  const offline = navigator.onLine === false;
  try {
    const outcome = await action(null, payload);
    const refused = outcome?.error;
    return {
      outcome,
      problem: refused ? (refusedInput(refused) ?? refusalWords(refused, failure)) : null,
    };
  } catch (error) {
    return { outcome: null, problem: thrownMessage(error, offline ? offlineFailure() : failure) };
  }
}

/**
 * A write through fate for something that shows its own progress and failure, like a
 * `ConfirmModal`'s `onConfirm`: it resolves to what to show, or null when it worked.
 * Anything drawing its own button uses `useFateAction`.
 */
export async function settleFateAction<Payload>(
  action: FateAction<Payload>,
  payload: FateActionInput<Payload>,
  failure: string,
): Promise<string | null> {
  return (await attempt(action, payload, failure)).problem;
}

/**
 * Whether a write worked, for one whose failure is shown nowhere: the page tries it again later, or
 * puts back what it showed. A write nobody waits for at all is `useBackgroundFateAction`.
 */
export async function fateActionWorked<Payload>(
  action: FateAction<Payload>,
  payload: FateActionInput<Payload>,
): Promise<boolean> {
  return (await attempt(action, payload, "")).problem === null;
}

/**
 * A write through fate, for a button or a form: `run` takes what the action takes (`input`,
 * `optimistic`, `delete`), `pending` is the button's `loading`, and `error` goes beside it.
 *
 * ```tsx
 * const remove = useFateAction(fate.actions.news.removeLink.with(NewsRowView), {
 *   failure: "Couldn’t remove it. Try again.",
 *   onSuccess: onClose,
 * });
 * <LoadingButton loading={remove.pending} loadingLabel="Removing…" onClick={() => remove.run({ input: { id } })}>
 *   Remove
 * </LoadingButton>
 * ```
 *
 * Bind what the page shows with `.with(View)`. `onSuccess` gets the record and what `run` was
 * given, and the button stays busy until it's done, so it may return `router.visit(…)`. An action
 * that does more than one write is a function of the same shape:
 * `async (_previous, draft: Draft) => fate.actions.thread.send(null, { input: await upload(draft) })`.
 *
 * Use this rather than React's `useActionState`, which takes the same action. While any async
 * action runs, React holds every other transition in the app until all of them end, since without
 * AsyncContext it can't tell whose update is whose (react.dev/reference/react/useTransition,
 * Caveats). Void opens pages in a transition, so a slow save would stop every link and
 * keep every other button busy. It also sends what fate throws to the error
 * boundary, which replaces the page.
 *
 * React says it may lift this. "React's useActionState" in `useFateAction.test.tsx` fails when it
 * does, and then this can be `useActionState` underneath, with no change to a caller.
 */
export function useFateAction<Payload, Outcome extends FateActionOutcome>(
  action: FateAction<Payload, Outcome>,
  {
    failure,
    onSuccess,
    repeat,
  }: {
    /** What to show when the server gave no reason: "Couldn’t save your hours. Try again." */
    failure: string;
    onSuccess?:
      | ((
          record: FateActionRecord<Outcome>,
          payload: FateActionInput<Payload>,
        ) => Promise<void> | void)
      | undefined;
    repeat?: PendingActionRepeat | undefined;
  },
) {
  const { running, ...state } = usePendingAction(
    async (payload: FateActionInput<Payload>) => {
      const { outcome, problem } = await attempt<Payload, Outcome>(action, payload, failure);
      if (problem !== null) {
        return problem;
      }
      if (outcome) {
        await onSuccess?.(outcome.result, payload);
      }
      return null;
    },
    { failure, repeat },
  );
  return { ...state, running: running?.[0] ?? null };
}

/**
 * A write nobody waits for: what someone opened, picked, or has seen. It returns the function that
 * sends it, which stays the same across renders, so an effect can call it. A failure is dropped,
 * so use it only where the next visit or the next pick makes up for one.
 */
export function useBackgroundFateAction<Payload>(
  action: FateAction<Payload>,
): (payload: FateActionInput<Payload>) => void {
  const latest = useRef(action);
  useEffect(() => {
    latest.current = action;
  }, [action]);
  return useCallback((payload) => {
    latest.current(null, payload).catch(() => undefined);
  }, []);
}
