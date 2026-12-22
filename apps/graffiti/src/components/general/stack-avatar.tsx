import { RecipientStatusType } from "@graffiti/lib/client-only/recipient-type";
import { cn } from "@graffiti/ui/lib/utils";
import { Avatar, AvatarFallback } from "@graffiti/ui/primitives/avatar";

import classes from "./stack-avatar.module.css";

export type StackAvatarProps = {
  first?: boolean;
  zIndex?: string;
  fallbackText?: string;
  type: RecipientStatusType;
  className?: string;
};

export const StackAvatar = ({
  first,
  zIndex,
  fallbackText = "",
  type,
  className,
}: StackAvatarProps) => (
  <Avatar
    className={cn(classes.root, !first && classes.stacked, className)}
    style={zIndex ? { zIndex: Number(zIndex) } : undefined}
  >
    <AvatarFallback className={STATUS_CLASSES[type]}>{fallbackText}</AvatarFallback>
  </Avatar>
);

const STATUS_CLASSES: Record<RecipientStatusType, string> = {
  [RecipientStatusType.UNSIGNED]: classes.unsigned,
  [RecipientStatusType.OPENED]: classes.opened,
  [RecipientStatusType.WAITING]: classes.waiting,
  [RecipientStatusType.COMPLETED]: classes.completed,
  [RecipientStatusType.REJECTED]: classes.rejected,
};
