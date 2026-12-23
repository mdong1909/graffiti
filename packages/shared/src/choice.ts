/** One option of a choice component (`ChoiceTiles`, `ChoiceSegments`, `ChoiceSelect`). */
export type ChoiceOption<T extends string> = { value: T; label: string };

/** The option whose value a control reported, typed, or null for one it doesn't offer. */
export function choiceFor<T extends string>(
  options: ReadonlyArray<ChoiceOption<T>>,
  value: string | null,
): T | null {
  return options.find((option) => option.value === value)?.value ?? null;
}
