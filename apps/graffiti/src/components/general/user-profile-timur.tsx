import timurImage from '@graffiti/assets/images/timur.png';
import { getAppUrl } from '@graffiti/lib/constants/app';
import { VerifiedIcon } from '@graffiti/ui/icons/verified';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Avatar, Box, Group, Stack, Text, Title } from '@mantine/core';
import { File } from 'lucide-react';

import classes from './user-profile-timur.module.css';

export type UserProfileTimurProps = {
  className?: string;
  rows?: number;
};

export const UserProfileTimur = ({ className, rows = 2 }: UserProfileTimurProps) => {
  const baseUrl = new URL(getAppUrl() ?? 'http://localhost:3000');

  return (
    <div className={cn(classes.root, className)}>
      <div className={classes.url}>{baseUrl.host}/u/timur</div>

      <Avatar src={timurImage} size={80} mt="md" alt="image of timur ercan founder of documenso" />

      <Box mt="lg">
        <Group justify="center" gap="xs">
          <Title order={2} size="h3" fw={600}>
            Timur Ercan
          </Title>

          <VerifiedIcon className={classes.verified} />
        </Group>

        <Text mt="md" size="sm" c="dimmed" ta="center" className={classes.bio}>
          Hey I’m Timur
        </Text>

        <Text mt={4} size="sm" c="dimmed" ta="center" className={classes.bio}>
          Pick any of the following agreements below and start signing to get started
        </Text>
      </Box>

      <div className={classes.list}>
        <div className={classes.listHeader}>Documents</div>

        {Array(rows)
          .fill(0)
          .map((_, index) => (
            <div key={index} className={classes.row}>
              <Group gap="xs" wrap="nowrap">
                <File size={32} strokeWidth={1.5} className={classes.fileIcon} />

                <Stack gap="xs">
                  <div className={cn(classes.line, classes.lineLong)} />
                  <div className={cn(classes.line, classes.lineShort)} />
                </Stack>
              </Group>

              <Button type="button" size="sm" className={classes.sign}>
                Sign
              </Button>
            </div>
          ))}
      </div>
    </div>
  );
};
