import { DOCUMENT_VISIBILITY } from "@graffiti/shared/constants/document-visibility.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { DocumentVisibility } from "@graffiti/shared/types/document-visibility.ts";
import type { SelectProps } from "@graffiti/ui/primitives/select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@graffiti/ui/primitives/tooltip";
import { InfoIcon } from "@phosphor-icons/react";
import { forwardRef } from "react";

import classes from "./settings-tooltip.module.css";

export type DocumentVisibilitySelectType = SelectProps & {
  currentTeamMemberRole?: string;
  isTeamSettings?: boolean;
  disabled?: boolean;
  canUpdateVisibility?: boolean;
};

export const DocumentVisibilitySelect = forwardRef<HTMLButtonElement, DocumentVisibilitySelectType>(
  (
    { currentTeamMemberRole, isTeamSettings = false, disabled, canUpdateVisibility, ...props },
    ref,
  ) => {
    const isAdmin = currentTeamMemberRole === TeamMemberRole.ADMIN;
    const isManager = currentTeamMemberRole === TeamMemberRole.MANAGER;
    const canEdit = isTeamSettings || canUpdateVisibility;

    return (
      <Select {...props} disabled={!canEdit || disabled}>
        <SelectTrigger ref={ref}>
          <SelectValue data-testid="documentVisibilitySelectValue" placeholder="Everyone" />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value={DocumentVisibility.EVERYONE}>
            {DOCUMENT_VISIBILITY.EVERYONE.value}
          </SelectItem>
          <SelectItem
            value={DocumentVisibility.MANAGER_AND_ABOVE}
            disabled={!isAdmin && !isManager}
          >
            {DOCUMENT_VISIBILITY.MANAGER_AND_ABOVE.value}
          </SelectItem>
          <SelectItem value={DocumentVisibility.ADMIN} disabled={!isAdmin}>
            {DOCUMENT_VISIBILITY.ADMIN.value}
          </SelectItem>
        </SelectContent>
      </Select>
    );
  },
);

DocumentVisibilitySelect.displayName = "DocumentVisibilitySelect";

export const DocumentVisibilityTooltip = () => {
  return (
    <Tooltip>
      <TooltipTrigger>
        <InfoIcon size={16} className={classes.infoIcon} />
      </TooltipTrigger>

      <TooltipContent className={classes.tooltip}>
        <h2>
          <strong>Document visibility</strong>
        </h2>

        <p>
          Controls which team members can view and access this document. The document owner and
          assigned recipients will always have access.
        </p>

        <ul className={classes.list}>
          <li>
            <strong>Everyone</strong> - Visible to you and all team members.
          </li>
          <li>
            <strong>Managers and above</strong> - Visible to you and team managers and admins.
          </li>
          <li>
            <strong>Admins only</strong> - Visible to you and team admins.
          </li>
        </ul>
      </TooltipContent>
    </Tooltip>
  );
};
