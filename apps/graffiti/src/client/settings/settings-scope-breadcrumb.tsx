import type { SettingsNavScope } from "@graffiti/shared/utils/settings-nav.ts";
import { Badge } from "@graffiti/ui/Badge";
import type { BadgeTone } from "@graffiti/ui/Badge";
import { CaretRightIcon, ShieldIcon, UserIcon, UsersIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import classes from "./settings-scope-breadcrumb.module.css";

export type SettingsScopeBreadcrumbProps = {
  scope: SettingsNavScope;
  scopeName: string;
  crumbs: Array<string>;
};

export const SettingsScopeBreadcrumb = ({
  scope,
  scopeName,
  crumbs,
}: SettingsScopeBreadcrumbProps) => {
  const { tone, Icon, label } = SCOPE_BADGE_CONFIG[scope];

  return (
    <nav
      aria-label="settings-scope-breadcrumb"
      className={classes.root}
      data-testid="settings-scope-breadcrumb"
    >
      <span>{scopeName}</span>

      {crumbs.map((crumb, idx) => {
        const isLeaf = idx === crumbs.length - 1;

        return (
          <span key={`${crumb}-${idx}`} className={classes.crumb}>
            <CaretRightIcon size={14} className={classes.separator} />
            <span className={isLeaf ? classes.leaf : undefined}>{crumb}</span>
          </span>
        );
      })}
      <Badge
        tone={tone}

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

const SCOPE_BADGE_CONFIG: Record<SettingsNavScope, { tone: BadgeTone; Icon: Icon; label: string }> =
  {
    team: { tone: "info", Icon: UsersIcon, label: "Team Settings" },
    account: { tone: "neutral", Icon: UserIcon, label: "Account Settings" },
    admin: { tone: "accent", Icon: ShieldIcon, label: "Admin Panel" },
  };
