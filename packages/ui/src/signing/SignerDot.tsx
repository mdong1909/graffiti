import { getRecipientCanvasColors } from "@graffiti/shared/recipient-colors.ts";
import type { TRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import type { CSSProperties } from "react";

import classes from "./SignerDot.module.css";

/** Sets `--signer-color` for what's inside, the color the signer's fields have on the page. */
export const signerColorStyle = (
  color: TRecipientColor,
): CSSProperties & { "--signer-color": string } => ({
  "--signer-color": getRecipientCanvasColors(color).baseRing,
});

/** Beside a signer's name, to match them to their fields. */
export const SignerDot = ({ color }: { color: TRecipientColor }) => (
  <span className={classes.dot} style={signerColorStyle(color)} aria-hidden />
);
