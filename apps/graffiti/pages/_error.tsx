import type { ErrorPageProps } from "@void/react";

import { ErrorMessage } from "../src/client/layouts/error-message";

export default function ErrorPage({ error }: ErrorPageProps) {
  return (
    <ErrorMessage
      status={error.status}
      heading="Oops! Something went wrong."
      message={error.message}
      reference={error.id}
    />
  );
}
