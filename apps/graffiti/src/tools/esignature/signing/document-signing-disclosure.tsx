import { Link } from "@void/react";
import { clsx } from "clsx";
import type { HTMLAttributes } from "react";

import { SIGNING_CONSENT } from "./signature-disclosure-text";

import classes from "./document-signing.module.css";

export type DocumentSigningDisclosureProps = HTMLAttributes<HTMLParagraphElement>;

export const DocumentSigningDisclosure = ({
  className,
  ...props
}: DocumentSigningDisclosureProps) => {
  return (
    <p className={clsx(classes.disclosure, className)} {...props}>
      {SIGNING_CONSENT}
      <span className={classes.disclosureMore}>
        Read the full{" "}
        <Link
          className={classes.disclosureLink}
          href="/articles/signature-disclosure"
          target="_blank"
        >
          signature disclosure
        </Link>
        .
      </span>
    </p>
  );
};
