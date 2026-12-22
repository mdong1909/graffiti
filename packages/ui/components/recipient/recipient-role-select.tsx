import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { isOneOf } from "@graffiti/shared/utils/one-of.ts";
import { ROLE_ICONS } from "@graffiti/ui/primitives/recipient-role-icons";
import type { SelectProps } from "@graffiti/ui/primitives/select";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@graffiti/ui/primitives/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@graffiti/ui/primitives/tooltip";
import { InfoIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { forwardRef } from "react";

import classes from "./recipient-role-select.module.css";

export type RecipientRoleSelectProps = SelectProps & {
  hideAssistantRole?: boolean;
  hideCCerRole?: boolean;
  hideViewerRole?: boolean;
  hideApproverRole?: boolean;

  isAssistantEnabled?: boolean;
};

export const RecipientRoleSelect = forwardRef<HTMLButtonElement, RecipientRoleSelectProps>(
  (
    {
      hideAssistantRole,
      hideCCerRole,
      hideViewerRole,
      hideApproverRole,
      isAssistantEnabled = true,
      ...props
    },
    ref,
  ) => (
    <Select {...props}>
      <SelectTrigger ref={ref} className={classes.trigger} title={props.value}>
        {isOneOf(Object.values(RecipientRole), props.value) ? ROLE_ICONS[props.value] : null}
      </SelectTrigger>

      <SelectContent align="end">
        <SelectItem value={RecipientRole.SIGNER}>
          <RoleOption role={RecipientRole.SIGNER} label="Needs to sign">
            The recipient is required to sign the document for it to be completed.
          </RoleOption>
        </SelectItem>

        {!hideApproverRole && (
          <SelectItem value={RecipientRole.APPROVER}>
            <RoleOption role={RecipientRole.APPROVER} label="Needs to approve">
              The recipient is required to approve the document for it to be completed.
            </RoleOption>
          </SelectItem>
        )}

        {!hideViewerRole && (
          <SelectItem value={RecipientRole.VIEWER}>
            <RoleOption role={RecipientRole.VIEWER} label="Needs to view">
              The recipient is required to view the document for it to be completed.
            </RoleOption>
          </SelectItem>
        )}

        {!hideCCerRole && (
          <SelectItem value={RecipientRole.CC}>
            <RoleOption role={RecipientRole.CC} label="Receives copy">
              The recipient is not required to take any action and receives a copy of the document
              after it is completed.
            </RoleOption>
          </SelectItem>
        )}

        {!hideAssistantRole && (
          <SelectItem value={RecipientRole.ASSISTANT} disabled={!isAssistantEnabled}>
            <RoleOption role={RecipientRole.ASSISTANT} label="Can prepare">
              {isAssistantEnabled
                ? "The recipient can prepare the document for later signers by pre-filling suggest values."
                : "Assistant role is only available when the document is in sequential signing mode."}
            </RoleOption>
          </SelectItem>
        )}
      </SelectContent>
    </Select>
  ),
);

RecipientRoleSelect.displayName = "RecipientRoleSelect";

type RoleOptionProps = {
  role: RecipientRole;
  label: string;
  children: ReactNode;
};

const RoleOption = ({ role, label, children }: RoleOptionProps) => (
  <div className={classes.option}>
    <div className={classes.optionLabel}>
      <span className={classes.optionIcon}>{ROLE_ICONS[role]}</span>
      {label}
    </div>

    <Tooltip>
      <TooltipTrigger>
        <InfoIcon size={16} />
      </TooltipTrigger>
      <TooltipContent className={classes.tooltip}>
        <p>{children}</p>
      </TooltipContent>
    </Tooltip>
  </div>
);
