import { useCopyToClipboard } from '@documenso/lib/client-only/hooks/use-copy-to-clipboard';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { Copy } from 'lucide-react';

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
    <div className="grid grid-cols-2 gap-4">
      {recoveryCodes.map((code) => (
        <div key={code} className="relative rounded-lg bg-muted p-4 font-mono text-muted-foreground md:text-center">
          <span>{code}</span>

          <div className="absolute inset-y-0 right-4 flex items-center justify-center">
            <button
              type="button"
              className="opacity-60 hover:opacity-80"
              onClick={() => void onCopyRecoveryCodeClick(code)}
            >
              <Copy className="h-5 w-5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
