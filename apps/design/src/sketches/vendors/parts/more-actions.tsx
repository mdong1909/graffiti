import { FormSection } from "@graffiti/ui/FormSection";
import { Button, Group } from "@mantine/core";
import { ArrowsMergeIcon } from "@phosphor-icons/react";

/** What the app has under the fields. A vendor nothing links to has Delete… too. */
export const MoreActions = () => (
  <FormSection title="More" divider>
    <Group gap="xs">
      <Button variant="default" size="xs" leftSection={<ArrowsMergeIcon size={14} />}>
        Merge with another…
      </Button>
    </Group>
  </FormSection>
);
