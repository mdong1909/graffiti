import { ADMIN_TAG_TYPE_MAP } from '@graffiti/lib/constants/admin-tags-translations';
import type { TAdminTagType } from '@graffiti/lib/types/admin-tags';
import { Badge } from '@graffiti/ui/primitives/badge';
import type { BadgeProps } from '@graffiti/ui/primitives/badge';
import { Group } from '@mantine/core';
import { FlagIcon, StickyNoteIcon } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type AdminTagTypeBadgeProps = {
  type: TAdminTagType;
};

export const AdminTagTypeBadge = ({ type }: AdminTagTypeBadgeProps) => {
  const { variant, Icon } = ADMIN_TAG_TYPE_BADGE_CONFIG[type];

  return (
    <Badge variant={variant} size="small">
      <Group component="span" gap={4} wrap="nowrap">
        <Icon size={12} />
        {ADMIN_TAG_TYPE_MAP[type]}
      </Group>
    </Badge>
  );
};

const ADMIN_TAG_TYPE_BADGE_CONFIG = {
  note: {
    variant: 'neutral',
    Icon: StickyNoteIcon,
  },
  flagged_for_review: {
    variant: 'warning',
    Icon: FlagIcon,
  },
} as const satisfies Record<TAdminTagType, { variant: BadgeProps['variant']; Icon: LucideIcon }>;
