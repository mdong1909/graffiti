import { AccountAvatar } from "@graffiti/ui/AccountAvatar";

import { PREVIEW_PEOPLE, previewAvatar } from "./previewPeople.ts";
import type { PreviewPersonKey } from "./previewPeople.ts";

/** Someone's avatar for a panel's simulated `preview`, or their initials when they have none. */
export function PreviewFace({ who, size = 28 }: { who: PreviewPersonKey; size?: number }) {
  return (
    <AccountAvatar
      name={PREVIEW_PEOPLE[who].name}
      src={previewAvatar(who)}
      size={size}
      color={PREVIEW_PEOPLE[who].color}
      variant="light"
    />
  );
}
