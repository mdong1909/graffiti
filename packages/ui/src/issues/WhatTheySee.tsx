import { Stack, Text } from "@mantine/core";

import { FormSection } from "../FormSection.tsx";

type WhatTheySeeProps = {
  /** "Their people", or "People from" the vendors by name. */
  who: string;
  commentCount: number;
  /** The names of the files they will see. */
  fileNames: ReadonlyArray<string>;
};

/** What someone is about to be shown of an issue, to check first. */
export const WhatTheySee = ({ who, commentCount, fileNames }: WhatTheySeeProps) => (
  <>
    <FormSection>
      <Text size="sm">
        {who} will see this issue’s whole history, with{" "}
        <strong>{commentCount === 1 ? "1 comment" : `${commentCount} comments`}</strong>, and
        whatever is added later. Tenders, bids and signing stay hidden.
      </Text>
    </FormSection>
    {fileNames.length > 0 && (
      <FormSection title={fileNames.length === 1 ? "1 file" : `${fileNames.length} files`}>
        <Stack gap={4}>
          {fileNames.map((name, index) => (
            <Text key={index} size="sm">
              {name}
            </Text>
          ))}
        </Stack>
      </FormSection>
    )}
  </>
);
