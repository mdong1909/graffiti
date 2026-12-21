import { ADMIN_RULE_TRIGGERS } from '@graffiti/lib/constants/admin-rules';
import { ADMIN_RULE_TRIGGER_MAP } from '@graffiti/lib/constants/admin-rules-translations';
import { ZAdminRuleTriggerSchema } from '@graffiti/lib/types/admin-rules';
import type { TAdminRuleTrigger } from '@graffiti/lib/types/admin-rules';
import { ZapIcon } from 'lucide-react';

import { AdminRuleTriggerBadge } from '~/components/general/admin-rules/admin-rule-badges';
import { FilterPill } from '~/components/general/filter-pill';

export type AdminRuleTriggerFilterProps = {
  value: TAdminRuleTrigger | null;
  onChange: (value: TAdminRuleTrigger | null) => void;
};

export const AdminRuleTriggerFilter = ({ value, onChange }: AdminRuleTriggerFilterProps) => {
  return (
    <FilterPill
      icon={ZapIcon}
      label="Trigger"
      value={value}
      onChange={(nextValue) => onChange(ZAdminRuleTriggerSchema.nullable().catch(null).parse(nextValue))}
      selectedLabel={value && <AdminRuleTriggerBadge trigger={value} />}
      options={ADMIN_RULE_TRIGGERS.map((trigger) => ({
        value: trigger,
        label: ADMIN_RULE_TRIGGER_MAP[trigger],
      }))}
    />
  );
};
