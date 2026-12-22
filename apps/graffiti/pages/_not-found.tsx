import type { ErrorPageProps } from "@void/react";

import { ErrorMessage } from "../src/client/layouts/error-message";

export default function NotFoundPage({ error }: ErrorPageProps) {
  return (
    <ErrorMessage
      status={error.status}
      heading="Page not found"
      message="The page you are looking for was moved, removed, renamed or might never have existed."
      reference={error.id}
    />
  );
}
