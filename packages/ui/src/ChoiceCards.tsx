import { choiceColumns } from "@graffiti/shared/form.ts";
import { Radio, SimpleGrid } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./ChoiceCards.module.css";

/** One of `ChoiceCards`' options. */
export type ChoiceCard<T extends string> = {
  value: T;
  label: string;
  /** One line on what it is, or marks that say it, like the faces of who it includes. */
  description: ReactNode;
  icon: Icon;
};

/**
 * Picks one of two to four kinds, as radio cards with an icon, a name and a line each. Use
 * it when the choice decides what the form is (a kind or type), or when an option needs a
 * line to explain it. Short options that only tweak a value stay a `SegmentedControl`, and
 * five or more a `Select`. One column on phones.
 */
export function ChoiceCards<T extends string>({
  label,
  isLabelHidden = false,
  value,
  onChange,
  options,
}: {
  label: string;
  /** Only read out, where a heading over it says the same. */
  isLabelHidden?: boolean | undefined;
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<ChoiceCard<T>>;
}) {
  return (
    <Radio.Group
      {...(isLabelHidden ? { "aria-label": label } : { label })}
      value={value}
      onChange={(next) => {
        const option = options.find((candidate) => candidate.value === next);
        if (option) {
          onChange(option.value);
        }
      }}
      styles={{ label: { marginBottom: 6 } }}
    >
      <SimpleGrid cols={{ base: 1, xs: choiceColumns(options.length) }} spacing="xs">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Radio.Card key={option.value} value={option.value} className={classes.card}>
              <div className={classes.inner}>
                <option.icon
                  size={20}
                  weight={selected ? "fill" : "regular"}
                  className={classes.icon}
                  aria-hidden
                />
                <div className={classes.text}>
                  <span className={classes.name}>{option.label}</span>
                  <span className={classes.description}>{option.description}</span>
                </div>
              </div>
            </Radio.Card>
          );
        })}
      </SimpleGrid>
    </Radio.Group>
  );
}
