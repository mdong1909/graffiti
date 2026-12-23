import { Pending } from "@graffiti/ui/loading/Pending";
import type { ReactNode } from "react";

import { QuietErrorBoundary } from "./errors/QuietErrorBoundary.tsx";

export interface ShellExtraProps {
  /** What it is, for the log and development's label: "Site banner". */
  name: string;
  /** What shows while it loads, and if it fails: what the page already knew, or nothing. */
  fallback?: ReactNode;
  /** What shows if it fails, when that differs: `null` for a cover that mustn't stay up. */
  failed?: ReactNode;
  children: ReactNode;
}

/**
 * How the frame around every page places an extra: something that reads data of its own and that a
 * page is fine without, like the site banner, a hint, or a count on an icon. It loads once the page
 * is up, and if it fails it shows `failed` (or `fallback`) and reports the error. Without the
 * boundary, one failed read replaces the whole app with the error page, since nothing around the
 * frame catches it. Lint's `graffiti/shell-boundaries-catch-errors` fails a loading boundary in the
 * frame that has no error boundary around it.
 */
export function ShellExtra({
  name,
  fallback = null,
  failed = fallback,
  children,
}: ShellExtraProps) {
  return (
    <QuietErrorBoundary name={name} fallback={failed}>
      <Pending clientOnly detail="none" fallback={fallback}>
        {children}
      </Pending>
    </QuietErrorBoundary>
  );
}
