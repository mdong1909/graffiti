import { Box } from "@mantine/core";
import type { BoxProps } from "@mantine/core";
import type { ReactElement, ReactNode, Ref } from "react";

/**
 * Real components drawn as a picture of the app, as a landing page or a tour shows them: they look
 * live but do nothing. No cursor, hover, pressed state, selection or typing; keyboard focus skips
 * them (`inert`), and screen readers read `label` instead of their parts. Keep the page's own
 * links and buttons outside it.
 */
export function Depiction({
  label,
  children,
  ref,
  style,
  ...box
}: BoxProps & {
  label: string;
  children: ReactNode;
  ref?: Ref<HTMLDivElement> | undefined;
}): ReactElement {
  return (
    <Box
      ref={ref}
      role="img"
      aria-label={label}
      {...box}
      style={[{ cursor: "default", userSelect: "none", WebkitUserSelect: "none" }, style]}
    >
      <div inert style={{ display: "contents", pointerEvents: "none" }}>
        {children}
      </div>
    </Box>
  );
}
