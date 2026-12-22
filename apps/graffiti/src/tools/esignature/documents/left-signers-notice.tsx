import { Notice } from "@graffiti/ui/primitives/notice";
import { Anchor } from "@mantine/core";
import { UserMinusIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { formatDocumentPath } from "../paths";
import type { TPendingSignature } from "./pending-signatures";

import classes from "./left-signers-notice.module.css";

const MAX_LISTED = 5;

type LeftSignersNoticeProps = {
  signatures: Array<TPendingSignature>;
};

/**
 * The open documents nobody can finish until a signer who left is replaced.
 */
export const LeftSignersNotice = ({ signatures }: LeftSignersNoticeProps) => {
  if (signatures.length === 0) {
    return null;
  }

  const hiddenCount = signatures.length - MAX_LISTED;

  return (
    <Notice
      tone="warning"
      icon={UserMinusIcon}
      title="Waiting on someone whose account is switched off"
      className={classes.notice}
    >
      <p>Open each document and replace the signer, or it can never be completed.</p>

      <ul className={classes.list}>
        {signatures.slice(0, MAX_LISTED).map((signature) => (
          <li key={signature.recipientId}>
            <Anchor
              inherit
              underline="always"
              renderRoot={(props) => (
                <Link href={formatDocumentPath(signature.envelopeId)} {...props} />
              )}
            >
              {signature.title}
            </Anchor>{" "}
            needs {signature.recipientName}
          </li>
        ))}

        {hiddenCount > 0 && <li>and {hiddenCount} more</li>}
      </ul>
    </Notice>
  );
};
