import type { LinkProps } from "@void/react";

import { ErrorView } from "./ErrorView.tsx";

/** The body of an app's `pages/_not-found.tsx`. */
export function PageNotFound({ homeHref }: { homeHref?: LinkProps["href"] | undefined }) {
  return (
    <ErrorView
      status={404}
      title="Page not found"
      message="Check the URL, or return to the homepage."
      homeHref={homeHref}
    />
  );
}
