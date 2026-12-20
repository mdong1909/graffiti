import { RecipientRole } from '@graffiti/db/enums';
import { ROLE_ICONS } from '@graffiti/ui/primitives/recipient-role-icons';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@graffiti/ui/primitives/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@graffiti/ui/primitives/tooltip';
import type { SelectProps } from '@radix-ui/react-select';
import { InfoIcon } from 'lucide-react';
import { forwardRef } from 'react';

import { isOneOf } from '@graffiti/lib/utils/one-of';
import { cn } from '../../lib/utils';

export type RecipientRoleSelectProps = SelectProps & {
  hideAssistantRole?: boolean;
  hideCCerRole?: boolean;
  hideViewerRole?: boolean;
  hideApproverRole?: boolean;

  isAssistantEnabled?: boolean;
};

export const RecipientRoleSelect = forwardRef<HTMLButtonElement, RecipientRoleSelectProps>(
  ({ hideAssistantRole, hideCCerRole, hideViewerRole, hideApproverRole, isAssistantEnabled = true, ...props }, ref) => (
    <Select {...props}>
      <SelectTrigger ref={ref} className="w-[50px] bg-background p-2" title={props.value}>
        {isOneOf(Object.values(RecipientRole), props.value) ? ROLE_ICONS[props.value] : null}
      </SelectTrigger>

      <SelectContent align="end">
        <SelectItem value={RecipientRole.SIGNER}>
          <div className="flex items-center">
            <div className="flex w-[150px] items-center">
              <span className="mr-2">{ROLE_ICONS[RecipientRole.SIGNER]}</span>
              Needs to sign
            </div>
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon className="h-4 w-4" />
              </TooltipTrigger>
              <TooltipContent className="z-9999 max-w-md p-4 text-foreground">
                <p>The recipient is required to sign the document for it to be completed.</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </SelectItem>

        {!hideApproverRole && (
          <SelectItem value={RecipientRole.APPROVER}>
            <div className="flex items-center">
              <div className="flex w-[150px] items-center">
                <span className="mr-2">{ROLE_ICONS[RecipientRole.APPROVER]}</span>
                Needs to approve
              </div>
              <Tooltip>
                <TooltipTrigger>
                  <InfoIcon className="h-4 w-4" />
                </TooltipTrigger>
                <TooltipContent className="z-9999 max-w-md p-4 text-foreground">
                  <p>The recipient is required to approve the document for it to be completed.</p>
                </TooltipContent>
              </Tooltip>
            </div>
          </SelectItem>
        )}

        {!hideViewerRole && (
          <SelectItem value={RecipientRole.VIEWER}>
            <div className="flex items-center">
              <div className="flex w-[150px] items-center">
                <span className="mr-2">{ROLE_ICONS[RecipientRole.VIEWER]}</span>
                Needs to view
              </div>
              <Tooltip>
                <TooltipTrigger>
                  <InfoIcon className="h-4 w-4" />
                </TooltipTrigger>
                <TooltipContent className="z-9999 max-w-md p-4 text-foreground">
                  <p>The recipient is required to view the document for it to be completed.</p>
                </TooltipContent>
              </Tooltip>
            </div>
          </SelectItem>
        )}

        {!hideCCerRole && (
          <SelectItem value={RecipientRole.CC}>
            <div className="flex items-center">
              <div className="flex w-[150px] items-center">
                <span className="mr-2">{ROLE_ICONS[RecipientRole.CC]}</span>
                Receives copy
              </div>
              <Tooltip>
                <TooltipTrigger>
                  <InfoIcon className="h-4 w-4" />
                </TooltipTrigger>
                <TooltipContent className="z-9999 max-w-md p-4 text-foreground">
                  <p>
                    The recipient is not required to take any action and receives a copy of the document after it is
                    completed.
                  </p>
                </TooltipContent>
              </Tooltip>
            </div>
          </SelectItem>
        )}

        {!hideAssistantRole && (
          <SelectItem
            value={RecipientRole.ASSISTANT}
            disabled={!isAssistantEnabled}
            className={cn(!isAssistantEnabled && 'cursor-not-allowed opacity-50 data-[disabled]:pointer-events-auto')}
          >
            <div className="flex items-center">
              <div className="flex w-[150px] items-center">
                <span className="mr-2">{ROLE_ICONS[RecipientRole.ASSISTANT]}</span>
                Can prepare
              </div>
              <Tooltip>
                <TooltipTrigger>
                  <InfoIcon className="h-4 w-4" />
                </TooltipTrigger>
                <TooltipContent className="z-9999 max-w-md p-4 text-foreground">
                  <p>
                    {isAssistantEnabled ? (
                      <>The recipient can prepare the document for later signers by pre-filling suggest values.</>
                    ) : (
                      <>Assistant role is only available when the document is in sequential signing mode.</>
                    )}
                  </p>
                </TooltipContent>
              </Tooltip>
            </div>
          </SelectItem>
        )}
      </SelectContent>
    </Select>
  ),
);

RecipientRoleSelect.displayName = 'RecipientRoleSelect';
