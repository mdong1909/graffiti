import { useEffect, useEffectEvent, useRef, useState } from "react";

import { recordMicrophone } from "./recordMicrophone.ts";
import type { LiveRecording, StartRecording } from "./recordMicrophone.ts";

type UseDictationOptions = {
  /** Turns a recording into words. An error's message is shown. */
  write: (recording: File, signal: AbortSignal) => Promise<string>;
  onWords: (words: string) => void;
  maxSeconds: number;
  /** The microphone, unless a test or a demo has its own. */
  record?: StartRecording | undefined;
};

type DictationState = "idle" | "starting" | "recording" | "writing" | "failed";

/**
 * Speaking instead of typing: records, stops by itself at `maxSeconds`, and hands over the words. A recording that
 * couldn't be written down is kept to try again, until it's discarded or the component goes away.
 */
export const useDictation = ({
  write,
  onWords,
  maxSeconds,
  record = recordMicrophone,
}: UseDictationOptions) => {
  const [state, setState] = useState<DictationState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<ReadonlyArray<number>>([]);
  const live = useRef<LiveRecording>(undefined);
  const kept = useRef<File>(undefined);
  // The one under way. Whatever an earlier one still answers is ignored.
  const run = useRef<AbortController>(undefined);

  const end = () => {
    run.current?.abort();
    run.current = undefined;
    live.current?.discard();
    live.current = undefined;
    kept.current = undefined;
  };

  const fail = (reason: unknown) => {
    setError(
      reason instanceof Error && reason.message !== ""
        ? reason.message
        : "Couldn’t write it down. Try again.",
    );
    setState("failed");
  };

  const writeDown = async (file: File, { signal }: AbortController) => {
    kept.current = file;
    setError(null);
    setState("writing");

    try {
      const words = await write(file, signal);

      if (!signal.aborted) {
        end();
        setState("idle");
        onWords(words);
      }
    } catch (error_) {
      if (!signal.aborted) {
        fail(error_);
      }
    }
  };

  const start = async () => {
    end();

    const current = new AbortController();

    run.current = current;
    setError(null);
    setSeconds(0);
    setLevels([]);
    setState("starting");

    try {
      const recording = await record();

      if (current.signal.aborted) {
        recording.discard();

        return;
      }

      live.current = recording;
      setState("recording");

      const file = await recording.file;

      if (!current.signal.aborted) {
        live.current = undefined;
        await writeDown(file, current);
      }
    } catch (error_) {
      if (!current.signal.aborted) {
        fail(error_);
      }
    }
  };

  const onTick = useEffectEvent((startedAt: number) => {
    const elapsed = (performance.now() - startedAt) / 1000;

    setSeconds(Math.min(maxSeconds, Math.floor(elapsed)));
    setLevels((current) => [...current, live.current?.readLevel() ?? 0].slice(-SHOWN_LEVELS));

    if (elapsed >= maxSeconds) {
      live.current?.stop();
    }
  });

  useEffect(() => {
    if (state !== "recording") {
      return;
    }

    const startedAt = performance.now();
    const timer = setInterval(() => onTick(startedAt), TICK_MS);

    return () => clearInterval(timer);
  }, [state]);

  const onLeave = useEffectEvent(end);

  useEffect(() => () => onLeave(), []);

  return {
    state,
    error,
    seconds,
    secondsLeft: maxSeconds - seconds,
    /** The latest, oldest first, each from 0 to 1. */
    levels,
    start: () => void start(),
    /** Ends the recording and has it written down. */
    stop: () => live.current?.stop(),
    discard: () => {
      end();
      setError(null);
      setState("idle");
    },
    /** Writes the same recording down again, or records when there is none. */
    retry: () => {
      if (kept.current && run.current) {
        void writeDown(kept.current, run.current);
      } else {
        void start();
      }
    },
  };
};

export type Dictation = ReturnType<typeof useDictation>;

const TICK_MS = 100;
export const SHOWN_LEVELS = 32;
