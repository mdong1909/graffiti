import type { ReactElement } from "react";

/** An app's own model mark, as an agent app draws its models with a component of its own. */
export function StandInModelMark(): ReactElement {
  return (
    <svg viewBox="0 0 32 32" width="1em" height="1em" aria-hidden>
      <rect width="32" height="32" rx="8" fill="currentColor" fillOpacity="0.14" />
      <path
        d="M10 11l6 5-6 5M17 22h6"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
