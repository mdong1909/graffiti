import { CopyTextButton } from '@graffiti/ui/components/common/copy-text-button';
import { Input } from '@graffiti/ui/primitives/input';
import { useToast } from '@graffiti/ui/primitives/use-toast';

export type WebhookSigningSecretProps = {
  secret: string;
};

export const WebhookSigningSecret = ({ secret }: WebhookSigningSecretProps) => {
  const { toast } = useToast();

  return (
    <div className="relative">
      <Input
        className="pr-12 font-mono text-sm"
        aria-label="Signing secret"
        name="createdSecret"
        readOnly
        value={secret}
      />

      <div className="absolute top-0 right-2 bottom-0 flex items-center justify-center">
        <CopyTextButton value={secret} onCopySuccess={() => toast({ title: 'Secret copied to clipboard' })} />
      </div>
    </div>
  );
};
