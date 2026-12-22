import { useCopyToClipboard } from '@graffiti/lib/client-only/hooks/use-copy-to-clipboard';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { ActionIcon, SimpleGrid } from '@mantine/core';
import { CopyIcon } from '@phosphor-icons/react';

import classes from './two-factor.module.css';

export type RecoveryCodeListProps = {
  recoveryCodes: Array<string>;
};

export const RecoveryCodeList = ({ recoveryCodes }: RecoveryCodeListProps) => {
  const { toast } = useToast();
  const [, copyToClipboard] = useCopyToClipboard();

  const onCopyRecoveryCodeClick = async (code: string) => {
    try {
      const result = await copyToClipboard(code);

      if (!result) {
        throw new Error('Unable to copy recovery code');
      }

      toast({
        title: 'Recovery code copied',
        description: 'Your recovery code has been copied to your clipboard.',
      });
    } catch {
      toast({
        title: 'Unable to copy recovery code',
        description: 'We were unable to copy your recovery code to your clipboard. Please try again.',
        variant: 'destructive',
      });
    }
  };

  return (
    <SimpleGrid cols={2} spacing="md">
      {recoveryCodes.map((code) => (
        <div key={code} className={classes.recoveryCode}>
          <span>{code}</span>

          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label="Copy recovery code"
            className={classes.recoveryCodeCopy}
            onClick={() => void onCopyRecoveryCodeClick(code)}
          >
            <CopyIcon size={20} />
          </ActionIcon>
        </div>
      ))}
    </SimpleGrid>
  );
};
