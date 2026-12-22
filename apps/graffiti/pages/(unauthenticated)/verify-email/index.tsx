import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Box, Flex, Text, Title } from '@mantine/core';
import { Link } from '@void/react';
import { AlertTriangleIcon, CheckCircle2Icon, XCircleIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { toHref } from '~/client/href';
import classes from '~/components/pages/unauthenticated/auth-page.module.css';

import type { Props } from './index.server';

export default function VerifyEmailPage({ state }: Props) {
  if (state === 'verified') {
    return (
      <VerifyEmailMessage
        icon={<CheckCircle2Icon className={cn(classes.bigIcon, classes.successIcon)} strokeWidth={2} />}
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
        icon={<XCircleIcon className={cn(classes.bigIcon, classes.dangerIcon)} strokeWidth={2} />}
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
        icon={<AlertTriangleIcon className={cn(classes.bigIcon, classes.warningIcon)} strokeWidth={2} />}
        title="Something went wrong"
        description="We were unable to verify your email. If your email is not verified already, please try again."
        href="/"
        action="Go back home"
      />
    );
  }

  return (
    <VerifyEmailMessage
      icon={<XCircleIcon className={cn(classes.bigIcon, classes.dangerIcon)} strokeWidth={2} />}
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
    <Flex align="flex-start" w="100%" maw="32rem">
      <div className={classes.sideIcon}>{icon}</div>

      <Box>
        <Title order={2} className={classes.heading}>
          {title}
        </Title>

        <Text c="dimmed" mt="md">
          {description}
        </Text>

        <Box mt="md">
          <Button asChild>
            <Link href={toHref(href)}>{action}</Link>
          </Button>
        </Box>
      </Box>
    </Flex>
  );
};
