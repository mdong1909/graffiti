import { Button, Collapse } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import { CaretDownIcon, CaretUpIcon } from "@phosphor-icons/react";
import { useId } from "react";
import type { ReactNode } from "react";

/**
 * A compact, quiet button with a caret that opens something under it: "3 environment
 * variables", "Limits", "Show". It's as wide as its label and says whether it's open to
 * screen readers. With `children`, it opens them under itself (Mantine's `Collapse`), keeping
 * its own state unless given `opened`. Without, it's only the toggle, for content that opens
 * somewhere else, like a `ListRow`'s `detail` when the toggle is the row's `end`.
 */
export function Disclosure({
  label,
  opened,
  onChange,
  children,
}: {
  label: ReactNode;
  opened?: boolean | undefined;
  onChange?: ((opened: boolean) => void) | undefined;
  children?: ReactNode | undefined;
}) {
  const [open, setOpen] = useUncontrolled({
    ...(opened !== undefined && { value: opened }),
    defaultValue: false,
    finalValue: false,
    ...(onChange !== undefined && { onChange }),
  });
  const id = useId();
  const Caret = open ? CaretUpIcon : CaretDownIcon;
  const button = (
    <Button
      variant="subtle"
      color="gray"
      size="compact-xs"
      w="fit-content"
      aria-expanded={open}
      aria-controls={children ? id : undefined}
      rightSection={<Caret size={12} />}
      onClick={() => setOpen(!open)}
    >
      {label}
    </Button>
  );
  if (!children) {
    return button;
  }
  return (
    <div>
      {button}
      <Collapse expanded={open} id={id}>
        {children}
      </Collapse>
    </div>
  );
}
