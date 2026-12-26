import type { TRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import { Text } from "@mantine/core";

import { SignerDot } from "./SignerDot.tsx";

import classes from "./SignerSummary.module.css";

type SignerSummaryProps = {
  name: string;
  email: string;
  color: TRecipientColor | null;
  fields: ReadonlyArray<string>;
};

export const SignerSummary = ({ name, email, color, fields }: SignerSummaryProps) => {
  const counts = new Map<string, number>();
  for (const label of fields) {
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const summary = Array.from(counts, ([label, n]) => (n > 1 ? label + " × " + n : label)).join(
    " · ",
  );
  return (
    <div className={classes.row}>
      {color && <SignerDot color={color} />}
      <Text size="sm" className={classes.identity}>
        {name || email}{" "}
        {name && (
          <Text span c="dimmed" inherit className={classes.email}>
            {email}
          </Text>
        )}
      </Text>
      <Text size="xs" c="dimmed" className={classes.count}>
        {color ? fields.length + (fields.length === 1 ? " field" : " fields") : "Receives copy"}
      </Text>
      {color && summary && (
        <Text size="xs" c="dimmed" className={classes.summary}>
          {summary}
        </Text>
      )}
    </div>
  );
};
