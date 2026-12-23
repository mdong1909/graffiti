import { Mark } from "@graffiti/ui/Mark";

import { getEventKind } from "./event-kinds";
import type { EstateEvent } from "./events";

export const EventMark = ({ event, size }: { event: EstateEvent; size: "xs" | "sm" }) => {
  const { icon, color } = getEventKind(event.kind);

  return <Mark icon={icon} color={color} size={size} />;
};
