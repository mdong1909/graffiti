export enum CheckboxValidationRules {
  SELECT_AT_LEAST = "Select at least",
  SELECT_EXACTLY = "Select exactly",
  SELECT_AT_MOST = "Select at most",
}

export const checkboxValidationSigns = [
  {
    label: "Select at least",
    value: ">=",
  },
  {
    label: "Select exactly",
    value: "=",
  },
  {
    label: "Select at most",
    value: "<=",
  },
] as const;
