import type { SettingsNavScope } from '@graffiti/lib/utils/settings-nav';
import { Badge } from '@graffiti/ui/primitives/badge';
import type { BadgeProps } from '@graffiti/ui/primitives/badge';
import type { LucideIcon } from 'lucide-react';
import { ChevronRightIcon, ShieldIcon, UserIcon, Users2Icon } from 'lucide-react';

import classes from './settings-scope-breadcrumb.module.css';

export type SettingsScopeBreadcrumbProps = {
  scope: SettingsNavScope;
  scopeName: string;
  crumbs: Array<string>;
};

export const SettingsScopeBreadcrumb = ({ scope, scopeName, crumbs }: SettingsScopeBreadcrumbProps) => {
  const { variant, Icon, label } = SCOPE_BADGE_CONFIG[scope];

  return (
    <nav aria-label="settings-scope-breadcrumb" className={classes.root} data-testid="settings-scope-breadcrumb">
      <span>{scopeName}</span>

      {crumbs.map((crumb, idx) => {
        const isLeaf = idx === crumbs.length - 1;

        return (
          <span key={`${crumb}-${idx}`} className={classes.crumb}>
            <ChevronRightIcon size={14} className={classes.separator} />
            <span className={isLeaf ? classes.leaf : undefined}>{crumb}</span>
          </span>
        );
      })}
      <Badge
        variant={variant}
        role="presentation"
        className={classes.chip}
        data-testid="settings-scope-breadcrumb-chip"
      >
        <span className={classes.chipLabel}>
          <Icon size={14} />
          {label}
        </span>
      </Badge>
    </nav>
  );
};

const SCOPE_BADGE_CONFIG: Record<
  SettingsNavScope,
  { variant: BadgeProps['variant']; Icon: LucideIcon; label: string }
> = {
  team: { variant: 'secondary', Icon: Users2Icon, label: 'Team Settings' },
  account: { variant: 'neutral', Icon: UserIcon, label: 'Account Settings' },
  admin: { variant: 'orange', Icon: ShieldIcon, label: 'Admin Panel' },
};
