import { Button, Menu } from "@mantine/core";
import { CaretDownIcon, CheckIcon, SortAscendingIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import classes from "./SortMenu.module.css";

/**
 * How a list is sorted, at the end of its heading (a `Section`'s `action`): what it's sorted by now,
 * and a menu of the rest. It hides nothing, so it's no filter: it has no chip, and Clear leaves it. A
 * table sorts by its column headings instead.
 *
 * ```tsx
 * <Section title="Your tickets" action={<SortMenu value={order} options={ORDERS} onChange={setOrder} />}>
 * ```
 */
export function SortMenu<Order extends string>({
  value,
  options,
  onChange,
}: {
  value: Order;
  options: ReadonlyArray<{ value: Order; label: string }>;
  onChange: (value: Order) => void;
}) {
  const current = options.find((option) => option.value === value)?.label;
  return (
    <Menu position="bottom-end">
      <Menu.Target>
        <Button
          variant="subtle"
          color="gray"
          size="compact-sm"
          leftSection={<SortAscendingIcon size={16} />}
          rightSection={<CaretDownIcon size={12} />}
          aria-label={fbs(
            ["Sorted by ", fbs.param("order", current ?? "")],
            "Names the button that says how a list is sorted (Recently updated) and opens the other ways",
          )}
        >
          {current}
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {options.map((option) => (
          <Menu.Item
            key={option.value}
            role="menuitemradio"
            aria-checked={option.value === value}
            leftSection={
              option.value === value ? <CheckIcon size={14} /> : <span className={classes.check} />
            }
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
