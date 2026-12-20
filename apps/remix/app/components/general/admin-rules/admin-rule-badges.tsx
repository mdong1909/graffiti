import { ADMIN_RULE_MODE_MAP, ADMIN_RULE_TRIGGER_MAP } from '@documenso/lib/constants/admin-rules-translations';
import type { TAdminRuleMode, TAdminRuleTrigger } from '@documenso/lib/types/admin-rules';
import { Badge } from '@documenso/ui/primitives/badge';
import { EyeIcon, PauseIcon, ShieldCheckIcon } from 'lucide-react';

type AdminRuleModeBadgeProps = {
  mode: TAdminRuleMode;
};

export const AdminRuleModeBadge = ({ mode }: AdminRuleModeBadgeProps) => {
  const { variant, Icon } = ADMIN_RULE_MODE_BADGE_CONFIG[mode];

  return (
    <Badge variant={variant} size="small" className="gap-1 whitespace-nowrap">
      <Icon className="h-3 w-3" />
      {ADMIN_RULE_MODE_MAP[mode]}
    </Badge>
  );
};

type AdminRuleTriggerBadgeProps = {
  trigger: TAdminRuleTrigger;
};

export const AdminRuleTriggerBadge = ({ trigger }: AdminRuleTriggerBadgeProps) => {
  return (
    <Badge variant="neutral" size="small" className="whitespace-nowrap">
      {ADMIN_RULE_TRIGGER_MAP[trigger]}
    </Badge>
  );
};

const ADMIN_RULE_MODE_BADGE_CONFIG = {
  ENFORCE: { variant: 'default', Icon: ShieldCheckIcon },
  MONITOR: { variant: 'secondary', Icon: EyeIcon },
  DISABLED: { variant: 'neutral', Icon: PauseIcon },
} as const;
