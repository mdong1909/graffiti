/**
 * What an error screen gives people to quote about a failure. A page's own error carries Void's
 * (`error.id`: the request's Ray ID, or a random one); a failure only the shell's boundaries saw
 * gets one made in the browser and reported the way Void reports its own (`reportBoundaryError`).
 */

/** Eight random hex digits. */
export function randomReference(random: (bytes: Uint8Array<ArrayBuffer>) => Uint8Array): string {
  return [...random(new Uint8Array(4))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** What a boundary caught: the page, a section, or a small part, which has a name fixed in code. */
export type FailedPart =
  | { readonly kind: "page" | "section" }
  | { readonly kind: "part"; readonly name: string };

/**
 * Passes a failure a boundary caught to `reportError()` with `reference` on it as `pageErrorId`,
 * as Void does for the page's own failures, so the browser logs it, the page's `error` listeners
 * (the app's own log, `browserReports.ts`; Send feedback's console errors) see it, and its reference
 * matches the screen. `failed` says which boundary it was.
 * A value that can't take the property, such as a string or a frozen error, goes as the `cause`
 * of an `Error` that carries it.
 */
export function reportBoundaryError(error: unknown, reference: string, failed: FailedPart): void {
  reportError(withReference(error, { pageErrorId: reference, failedPart: failed }));
}

/** An error the window heard of: what failed, and the reference on its screen. */
export interface HeardFailure {
  readonly kind: FailedPart["kind"] | "uncaught";
  readonly part: string | null;
  readonly reference: string | null;
}

/** What `reportBoundaryError`, or Void, said of an error the window heard of. */
export function failedPartOf(error: unknown): HeardFailure {
  const marks: Partial<ReportedMarks> = typeof error === "object" && error !== null ? error : {};
  const { pageErrorId = null, failedPart } = marks;
  if (failedPart === undefined) {
    // Void marks a page's own failure with the reference alone.
    return { kind: pageErrorId === null ? "uncaught" : "page", part: null, reference: pageErrorId };
  }
  return {
    kind: failedPart.kind,
    part: failedPart.kind === "part" ? failedPart.name : null,
    reference: pageErrorId,
  };
}

/** What a reported error carries. */
interface ReportedMarks {
  pageErrorId: string;
  failedPart: FailedPart;
}

function withReference(error: unknown, marks: ReportedMarks): object {
  if (typeof error === "object" && error !== null) {
    try {
      Object.assign(error, marks);
      return error;
    } catch {
      // Frozen, sealed, or a proxy that refuses the property.
    }
  }
  const message = error instanceof Error ? error.message : String(error);
  return Object.assign(new Error(message, { cause: error }), marks);
}
