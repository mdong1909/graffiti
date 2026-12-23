import type { SettingTier } from "@graffiti/shared/admin/define.ts";
import { Badge } from "@graffiti/ui/Badge";
import type { BadgeTone } from "@graffiti/ui/Badge";
import { GlobeIcon, NotePencilIcon, UsersThreeIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

/** How each tier that limits changes is marked. A standard setting has no badge. */
const TIERS: Record<
  Exclude<SettingTier, "standard">,
  { label: string; tone: BadgeTone; icon: Icon; tip: string }
> = {
  careful: {
    label: "Careful",
    tone: "warning",
    icon: NotePencilIcon,
    tip: "Changing it needs a reason, so every admin can see why it changed. The reason goes in the audit log and every admin’s notifications.",
  },
  "two-admin": {
    label: "Two admins",
    tone: "danger",
    icon: UsersThreeIcon,
    tip: "One admin proposes a change and another approves it within seven days. Nothing changes until then.",
  },
};

/**
 * What kind of setting it is, beside its name: who may change it (Careful, Two admins) and who
 * can read it (Public). Each badge says what it means on hover and focus.
 */
export function SettingBadges({ tier, isPublic }: { tier: SettingTier; isPublic: boolean }) {
  const limit = tier === "standard" ? null : TIERS[tier];
  return (
    <>
      {limit && (
        <Badge size="xs" tone={limit.tone} icon={<limit.icon weight="bold" />} tip={limit.tip}>
          {limit.label}
        </Badge>
      )}
      {isPublic && (
        <Badge
          size="xs"
          icon={<GlobeIcon weight="bold" />}
          tip="Anyone signed in can read it, because pages in the browser use it."
        >
          Public
        </Badge>
      )}
    </>
  );
}
