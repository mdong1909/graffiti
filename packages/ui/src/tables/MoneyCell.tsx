import { formatMoney } from "@graffiti/shared/utils/format-money.ts";

import { Badge } from "../Badge.tsx";

type MoneyCellProps = {
  amount: number;
  /** For a bill. A yearly cost reads better without them. */
  hasCents?: boolean;
  /** What's wrong with it, in a word: "Overdue". */
  problem?: string;
};

/** An amount in dollars. Its column is `isNumber`. */
export const MoneyCell = ({ amount, hasCents, problem }: MoneyCellProps) => (
  <>
    {formatMoney(amount, hasCents)}
    {problem && (
      <>
        {" "}
        <Badge tone="danger" size="xs">
          {problem}
        </Badge>
      </>
    )}
  </>
);
