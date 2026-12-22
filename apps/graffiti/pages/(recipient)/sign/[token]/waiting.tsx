import { Button } from '@graffiti/ui/primitives/button';
import { Box, Center, Text, Title } from '@mantine/core';
import { Link } from '@void/react';
import { toHref } from '~/client/href';

import { RecipientBranding } from '~/components/general/recipient-branding';
import { useCspNonce } from '~/utils/nonce';

import type { Props } from './waiting.server';

export default function WaitingForTurnToSignPage(props: Props) {
  const { documentPathForEditing, branding } = props;
  const cspNonce = useCspNonce();

  return (
    <>
      <RecipientBranding branding={branding} cspNonce={cspNonce} />
      <Center pos="relative" py={48} px="md">
        <Box w="100%" maw="28rem" ta="center">
          <Title order={2} fz={30} fw={700}>
            Waiting for Your Turn
          </Title>

          <Text c="dimmed" size="sm" mt="xs">
            It's currently not your turn to sign. You will receive an email with instructions once it's your turn to
            sign the document.
          </Text>

          <Text c="dimmed" size="sm" mt="md">
            Please check your email for updates.
          </Text>

          <Box mt="md">
            {documentPathForEditing ? (
              <Button variant="link" asChild>
                <Link href={toHref(documentPathForEditing)}>Were you trying to edit this document instead?</Link>
              </Button>
            ) : (
              <Button variant="link" asChild>
                <Link href="/">Return Home</Link>
              </Button>
            )}
          </Box>
        </Box>
      </Center>
    </>
  );
}
