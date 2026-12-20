import { Button } from '@documenso/ui/primitives/button';
import { XCircle } from 'lucide-react';
import { Link } from 'react-router';

import { appMetaTags } from '~/utils/meta';

export function meta() {
  return appMetaTags('Verify Email');
}

export default function EmailVerificationWithoutTokenPage() {
  return (
    <div className="w-screen max-w-lg px-4">
      <div className="flex w-full items-start">
        <div className="mt-1 mr-4 hidden md:block">
          <XCircle className="h-10 w-10 text-destructive" strokeWidth={2} />
        </div>

        <div>
          <h2 className="font-bold text-2xl md:text-4xl">Uh oh! Looks like you're missing a token</h2>

          <p className="mt-4 text-muted-foreground">
            It seems that there is no token provided, if you are trying to verify your email please follow the link in
            your email.
          </p>

          <Button className="mt-4" asChild>
            <Link to="/">Go back home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
