import { ActionIcon, Tooltip } from "@mantine/core";
import type { ActionIconProps } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";

type RowIconProps = Pick<ActionIconProps, "variant" | "color" | "size" | "className"> & {
  icon: Icon;
  label: string;
  isDisabled?: boolean;
};

/** An icon button in a row, named by its tooltip, which a disabled one shows too. */
export const RowIcon = ({
  icon: Glyph,
  label,
  isDisabled = false,
  size = 28,
  ...props
}: RowIconProps) => (
  <Tooltip label={label}>
    <ActionIcon
      {...props}
      size={size}
      aria-label={label}
      aria-disabled={isDisabled || undefined}
      data-disabled={isDisabled || undefined}
    >
      <Glyph size={16} />
    </ActionIcon>
  </Tooltip>
);
