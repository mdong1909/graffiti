import { randomReference, reportBoundaryError } from "@graffiti/client/errors/reference.ts";
import type { FailedPart } from "@graffiti/client/errors/reference.ts";
import { Component } from "react";
import type { ReactNode } from "react";

import { recordFailure } from "./recent.ts";

/** A failure one of the shell's boundaries caught, for whatever it draws in the part's place. */
export interface CaughtFailure {
  error: Error;
  /** Made when it was caught, logged with it, and shown to quote. */
  reference: string;
  at: Date;
  /** How many times the part had been drawn again before this. */
  redraws: number;
  /** Draws the part again. */
  redraw: () => void;
}

interface FailureBoundaryProps {
  /** Which part this is, for the log. */
  failed: FailedPart;
  /**
   * What the screen calls it, for the failures Send feedback attaches: "This page", or a section's
   * heading. Leave it out where nobody is told that it failed.
   */
  where?: string | undefined;
  /** What the part is about: when it changes, the part is drawn again. */
  resetKey?: string | number | undefined;
  /** What stands in the part's place. */
  look: (failure: CaughtFailure) => ReactNode;
  children: ReactNode;
}

interface FailureBoundaryState {
  caught: Pick<CaughtFailure, "error" | "reference" | "at"> | null;
  redraws: number;
  resetKey: string | number | undefined;
}

/**
 * The one class that catches what a part of a page throws in the browser: it reports the error with
 * a reference (`reportBoundaryError`) and draws `look` in its place. `PagePart`, `Section`, and
 * `PageErrorBoundary` are this with a look of their own, so use one of them. A failure while the
 * server renders still fails the page (`docs/errors.md`).
 */
export class FailureBoundary extends Component<FailureBoundaryProps, FailureBoundaryState> {
  override state: FailureBoundaryState = {
    caught: null,
    redraws: 0,
    resetKey: this.props.resetKey,
  };

  static getDerivedStateFromError(error: unknown): Pick<FailureBoundaryState, "caught"> {
    return {
      caught: {
        error: error instanceof Error ? error : new Error(String(error)),
        reference: randomReference((bytes) => crypto.getRandomValues(bytes)),
        at: new Date(),
      },
    };
  }

  static getDerivedStateFromProps(
    { resetKey }: FailureBoundaryProps,
    state: FailureBoundaryState,
  ): FailureBoundaryState | null {
    return resetKey === state.resetKey ? null : { caught: null, redraws: 0, resetKey };
  }

  override componentDidCatch(error: unknown) {
    const { caught } = this.state;
    const { failed, where } = this.props;
    reportBoundaryError(error, caught?.reference ?? "none", failed);
    if (caught && where !== undefined) {
      recordFailure(recentFailure(caught, where));
    }
  }

  redraw = () => {
    this.setState(({ redraws }) => ({ caught: null, redraws: redraws + 1 }));
  };

  override render() {
    const { caught, redraws } = this.state;
    return caught
      ? this.props.look({ ...caught, redraws, redraw: this.redraw })
      : this.props.children;
  }
}

/** A failure as a report carries it. */
export function recentFailure(
  { reference, error, at }: Pick<CaughtFailure, "error" | "reference" | "at">,
  where: string,
) {
  return { reference, where, status: null, message: error.message, at: at.getTime() };
}
