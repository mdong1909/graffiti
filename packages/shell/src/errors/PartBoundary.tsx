import { randomReference, reportBoundaryError } from "@graffiti/client/errors/reference.ts";
import { Component } from "react";
import type { ReactNode } from "react";

interface PartBoundaryState {
  error: Error | null;
}

/** Whether fate failed because the server has no such record, or keeps it from the viewer. */
function isMissingRecord(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && "code" in error && error.code === "NOT_FOUND"
  );
}

/**
 * Around each part of a page about one thing (`EntityPage`'s sections, facts, and actions). A page
 * takes a missing record to mean the thing it's about doesn't exist, and puts its "missing" screen
 * in place of everything. Only the page's own read may say that, so a part whose record is missing,
 * or refused to the viewer, is left out here, and reported, since a part should ask in a way that
 * comes back as nothing. Any other failure goes on to whoever draws it.
 */
export class PartBoundary extends Component<{ children: ReactNode }, PartBoundaryState> {
  override state: PartBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): PartBoundaryState {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  override componentDidCatch(error: unknown) {
    if (isMissingRecord(error)) {
      reportBoundaryError(
        error,
        randomReference((bytes) => crypto.getRandomValues(bytes)),
        { kind: "section" },
      );
    }
  }

  override render() {
    const { error } = this.state;
    if (!error) {
      return this.props.children;
    }
    if (isMissingRecord(error)) {
      return null;
    }
    throw error;
  }
}
