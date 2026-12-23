import { fbs } from "fbtee";

import { Badge } from "../Badge.tsx";

/**
 * "On leave", wherever someone's name or whereabouts show. In a list it takes the place of their
 * local time, which would read as whether they're around.
 */
export function OnLeaveBadge({ size = "sm" }: { size?: "xs" | "sm" | undefined }) {
  return (
    <Badge variant="outline" size={size}>
      {fbs("On leave", "Badge on someone who is away from work, such as on parental leave")}
    </Badge>
  );
}
