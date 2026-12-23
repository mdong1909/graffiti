import { useCopyToClipboard } from "@graffiti/client/hooks/use-copy-to-clipboard.ts";
import { UnstyledButton } from "@mantine/core";
import { CheckSquareIcon, CopyIcon } from "@phosphor-icons/react";
import { useState } from "react";

import classes from "./copy-text-button.module.css";

export type CopyTextButtonProps = {
  value: string;
  badgeContentUncopied?: React.ReactNode;
  badgeContentCopied?: React.ReactNode;
  onCopySuccess?: () => void;
};

export const CopyTextButton = ({
  value,
  onCopySuccess,
  badgeContentUncopied,
  badgeContentCopied,
}: CopyTextButtonProps) => {
  const [, copy] = useCopyToClipboard();

  // Only a swap after a click fades in, not the first icon the page shows.
  const [hasCopied, setHasCopied] = useState(false);
  const [copiedTimeout, setCopiedTimeout] = useState<NodeJS.Timeout | null>(null);

  const onCopy = async () => {
    await copy(value).then(() => onCopySuccess?.());

    if (copiedTimeout) {
      clearTimeout(copiedTimeout);
    }

    setHasCopied(true);
    setCopiedTimeout(
      setTimeout(() => {
        setCopiedTimeout(null);
      }, 2000),
    );
  };

  return (
    <UnstyledButton className={classes.button} onClick={async () => onCopy()}>
      <div
        className={classes.content}
        key={copiedTimeout ? "copied" : "copy"}
        data-swapped={hasCopied || undefined}
      >
        {copiedTimeout ? badgeContentCopied : badgeContentUncopied}

        <div
          className={classes.icon}
          data-has-badge={Boolean(badgeContentCopied || badgeContentUncopied) || undefined}
        >
          {copiedTimeout ? <CheckSquareIcon size={14} /> : <CopyIcon size={14} />}
        </div>
      </div>
    </UnstyledButton>
  );
};
