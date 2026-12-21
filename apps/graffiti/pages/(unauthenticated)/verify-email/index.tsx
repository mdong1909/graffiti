import { Button } from '@graffiti/ui/primitives/button';
import { Link } from '@void/react';
import { AlertTriangleIcon, CheckCircle2Icon, XCircleIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { toHref } from '~/client/href';

import type { Props } from './index.server';

export default function VerifyEmailPage({ state }: Props) {
  if (state === 'verified') {
    return (
      <VerifyEmailMessage
        icon={<CheckCircle2Icon className="h-10 w-10 text-green-500" strokeWidth={2} />}
        title="Email Confirmed!"
        description="Your email has been successfully confirmed! You can now use all features of Graffiti."
        href="/"
        action="Continue"
      />
    );
  }

  if (state === 'expired') {
    return (
      <VerifyEmailMessage
        icon={<XCircleIcon className="h-10 w-10 text-destructive" strokeWidth={2} />}
        title="Your token has expired!"
        description="It seems that the provided token has expired. Request a new confirmation email and try again."
        href="/unverified-account"
        action="Request a new email"
      />
    );
  }

  if (state === 'failed') {
    return (
      <VerifyEmailMessage
        icon={<AlertTriangleIcon className="h-10 w-10 text-yellow-500" strokeWidth={2} />}
        title="Something went wrong"
        description="We were unable to verify your email. If your email is not verified already, please try again."
        href="/"
        action="Go back home"
      />
    );
  }

  return (
    <VerifyEmailMessage
      icon={<XCircleIcon className="h-10 w-10 text-destructive" strokeWidth={2} />}
      title="Uh oh! Looks like you're missing a token"
      description="It seems that there is no token provided, if you are trying to verify your email please follow the link in your email."
      href="/"
      action="Go back home"
    />
  );
}

type VerifyEmailMessageProps = {
  icon: ReactNode;
  title: string;
  description: string;
  href: string;
  action: string;
};

const VerifyEmailMessage = ({ icon, title, description, href, action }: VerifyEmailMessageProps) => {
  return (
    <div className="w-screen max-w-lg px-4">
      <div className="flex w-full items-start">
        <div className="mt-1 mr-4 hidden md:block">{icon}</div>

        <div>
          <h2 className="font-bold text-2xl md:text-4xl">{title}</h2>

          <p className="mt-4 text-muted-foreground">{description}</p>

          <Button className="mt-4" asChild>
            <Link href={toHref(href)}>{action}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
};
