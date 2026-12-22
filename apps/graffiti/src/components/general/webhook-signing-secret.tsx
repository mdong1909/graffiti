import { CopyTextButton } from '@graffiti/ui/components/common/copy-text-button';
import { Input } from '@graffiti/ui/primitives/input';
import { useToast } from '@graffiti/ui/primitives/use-toast';

import classes from './webhook-signing-secret.module.css';

export type WebhookSigningSecretProps = {
  secret: string;
};

export const WebhookSigningSecret = ({ secret }: WebhookSigningSecretProps) => {
  const { toast } = useToast();

  return (
    <div className={classes.root}>
      <Input className={classes.input} aria-label="Signing secret" name="createdSecret" readOnly value={secret} />

      <div className={classes.copy}>
        <CopyTextButton value={secret} onCopySuccess={() => toast({ title: 'Secret copied to clipboard' })} />
      </div>
    </div>
  );
};
