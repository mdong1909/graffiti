import { useCopyToClipboard } from '@graffiti/lib/client-only/hooks/use-copy-to-clipboard';
import { Button } from '@graffiti/ui/primitives/button';
import { CheckSquareIcon, CopyIcon } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';

import classes from './copy-text-button.module.css';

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

  const [copiedTimeout, setCopiedTimeout] = useState<NodeJS.Timeout | null>(null);

  const onCopy = async () => {
    await copy(value).then(() => onCopySuccess?.());

    if (copiedTimeout) {
      clearTimeout(copiedTimeout);
    }

    setCopiedTimeout(
      setTimeout(() => {
        setCopiedTimeout(null);
      }, 2000),
    );
  };

  return (
    <Button type="button" variant="none" className={classes.button} onClick={async () => onCopy()}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          className={classes.content}
          key={copiedTimeout ? 'copied' : 'copy'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
        >
          {copiedTimeout ? badgeContentCopied : badgeContentUncopied}

          <div
            className={classes.icon}
            data-has-badge={Boolean(badgeContentCopied || badgeContentUncopied) || undefined}
          >
            {copiedTimeout ? <CheckSquareIcon size={14} /> : <CopyIcon size={14} />}
          </div>
        </motion.div>
      </AnimatePresence>
    </Button>
  );
};
