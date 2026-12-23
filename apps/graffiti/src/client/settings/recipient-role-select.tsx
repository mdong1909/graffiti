import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { isOneOf } from "@graffiti/shared/utils/one-of.ts";
import { HelpTip } from "@graffiti/ui/HelpTip";
import { CheckIcon, Combobox, InputBase, useCombobox } from "@mantine/core";
import { InfoIcon } from "@phosphor-icons/react";

import { ROLE_ICONS } from "./recipient-role-icons";

import classes from "./recipient-role-select.module.css";

export type RecipientRoleSelectProps = {
  value?: string;
  // Method syntax, so callers can take a narrower union such as the role enum.
  onValueChange?(this: void, value: string): void;
  disabled?: boolean;

  hideAssistantRole?: boolean;
  hideCCerRole?: boolean;
  hideViewerRole?: boolean;
  hideApproverRole?: boolean;

  isAssistantEnabled?: boolean;
};

/** A button rather than Mantine's `Select`, which is a text input and can't show just the role's icon. */
export const RecipientRoleSelect = ({
  value,
  onValueChange,
  disabled,
  hideAssistantRole,
  hideCCerRole,
  hideViewerRole,
  hideApproverRole,
  isAssistantEnabled = true,
}: RecipientRoleSelectProps) => {
  const combobox = useCombobox({
    onDropdownClose: () => combobox.resetSelectedOption(),
    onDropdownOpen: () => combobox.updateSelectedOptionIndex("active", { scrollIntoView: true }),
  });

  const options = [
    {
      role: RecipientRole.SIGNER,
      label: "Needs to sign",
      help: "The recipient is required to sign the document for it to be completed.",
    },
    {
      role: RecipientRole.APPROVER,
      label: "Needs to approve",
      help: "The recipient is required to approve the document for it to be completed.",
      hidden: hideApproverRole,
    },
    {
      role: RecipientRole.VIEWER,
      label: "Needs to view",
      help: "The recipient is required to view the document for it to be completed.",
      hidden: hideViewerRole,
    },
    {
      role: RecipientRole.CC,
      label: "Receives copy",
      help: "The recipient is not required to take any action and receives a copy of the document after it is completed.",
      hidden: hideCCerRole,
    },
    {
      role: RecipientRole.ASSISTANT,
      label: "Can prepare",
      help: isAssistantEnabled
        ? "The recipient can prepare the document for later signers by pre-filling suggest values."
        : "Assistant role is only available when the document is in sequential signing mode.",
      hidden: hideAssistantRole,
      disabled: !isAssistantEnabled,
    },
  ];

  const onOptionSubmit = (role: string) => {
    combobox.closeDropdown();

    if (role !== value) {
      onValueChange?.(role);
    }
  };

  return (
    <Combobox
      store={combobox}
      position="bottom-end"
      width="max-content"
      onOptionSubmit={onOptionSubmit}
    >
      <Combobox.Target targetType="button" withExpandedAttribute>
        <InputBase
          component="button"
          type="button"
          pointer
          className={classes.trigger}
          title={value}
          disabled={disabled}
          rightSection={<Combobox.Chevron />}
          rightSectionPointerEvents="none"
          onClick={() => combobox.toggleDropdown()}
        >
          {isOneOf(Object.values(RecipientRole), value) ? ROLE_ICONS[value] : null}
        </InputBase>
      </Combobox.Target>

      <Combobox.Dropdown>
        <Combobox.Options>
          {options.map((option) =>
            option.hidden ? null : (
              <Combobox.Option
                key={option.role}
                value={option.role}
                disabled={option.disabled}
                active={option.role === value}
                aria-selected={option.role === value}
                className={classes.option}
              >
                <CheckIcon
                  size={10}
                  className={classes.check}
                  data-checked={option.role === value || undefined}
                  aria-hidden
                />

                <span className={classes.optionLabel}>
                  {ROLE_ICONS[option.role]}
                  {option.label}
                </span>

                <HelpTip label="About this role" icon={InfoIcon} size={16}>
                  {option.help}
                </HelpTip>
              </Combobox.Option>
            ),
          )}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
};
