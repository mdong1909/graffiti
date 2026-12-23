import type { HTMLAttributes, Ref } from "react";

import classes from "./OrbitLoader.module.css";

/**
 * The spinner: a dot going round a plain ring, both in `--loader-color`. Registered as Mantine Loader's
 * `orbit` type and made the default in the theme, so `<Loader />` and every loading button draw it.
 * Mantine sets `--loader-size` and `--loader-color` on it.
 */
export function OrbitLoader({
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { ref?: Ref<HTMLSpanElement> | undefined }) {
  return <span className={`${classes.root} ${className ?? ""}`} {...props} />;
}
