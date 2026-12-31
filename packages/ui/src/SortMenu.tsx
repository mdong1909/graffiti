import { Button, Menu, Text } from "@mantine/core";
import { CaretDownIcon, CheckIcon, SortAscendingIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

/**
 * How a list is sorted: what it's sorted by now, and a menu of the rest. It goes at the end of a list's
 * heading (a `Section`'s `action`), or at the start of the row over a page of tiles, with
 * `align="start"`. It hides nothing, so it's no filter: it has no chip, and Clear leaves it. A table
 * sorts by its column headings instead.
 *
 * ```tsx
 * <Section title="Your tickets" action={<SortMenu value={order} options={ORDERS} onChange={setOrder} />}>
 * ```
 */
export function SortMenu<Order extends string>({
  value,
  options,
  onChange,
  align = "end",
}: {
  value: Order;
  options: ReadonlyArray<{ value: Order; label: string }>;
  onChange: (value: Order) => void;
  /** The end of its row it's at, which its menu lines up with. */
  align?: "start" | "end";
}) {
  const current = options.find((option) => option.value === value)?.label;
  return (
    <Menu position={`bottom-${align}`}>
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
          <Text span inherit truncate>
            {current}
          </Text>
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {options.map((option) => (
          <Menu.RadioItem
            key={option.value}
            value={option.value}
            checked={option.value === value}
            checkIcon={<CheckIcon size={14} />}
            closeMenuOnClick
            onChange={() => onChange(option.value)}
          >
            {option.label}
          </Menu.RadioItem>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
