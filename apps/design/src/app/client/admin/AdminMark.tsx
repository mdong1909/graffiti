import { ShieldCheckIcon } from "@phosphor-icons/react";

/**
 * The mark on admin actions: whoever sees it can tell this isn't something everyone can do.
 * Read out as "Admin", so a screen reader hears it too.
 */
export function AdminMark({ size }: { size: number }) {
  return (
    <ShieldCheckIcon
      size={size}
      weight="fill"
      color="var(--mantine-color-lime-7)"
      role="img"
      aria-label="Admin"
    />
  );
}
