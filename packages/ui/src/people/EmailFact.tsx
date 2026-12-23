import { Anchor } from "@mantine/core";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react";

import { PageFact } from "../PageFact.tsx";

/**
 * Someone's email address as a fact on their page, opening a message to them. An address too long
 * for the column goes on a second line at its `@`, so it's always there to read whole.
 *
 * ```tsx
 * { label: "Email", value: <EmailFact email="ana@example.com" /> }
 * ```
 */
export function EmailFact({ email }: { email: string }) {
  const domain = email.lastIndexOf("@") + 1;
  return (
    <PageFact icon={EnvelopeSimpleIcon}>
      <Anchor href={`mailto:${email}`} inherit>
        {email.slice(0, domain)}
        <wbr />
        {email.slice(domain)}
      </Anchor>
    </PageFact>
  );
}
