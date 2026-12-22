import { Separator } from "@graffiti/ui/primitives/separator";
import { ActionIcon, Group, Stack, Text } from "@mantine/core";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";

import classes from "./editor-form.module.css";

type EditorFormValuesSectionProps = {
  title: React.ReactNode;
  onAdd?: () => void;
  children: React.ReactNode;
};

export const EditorFormValuesSection = ({
  title,
  onAdd,
  children,
}: EditorFormValuesSectionProps) => {
  return (
    <Stack component="section" gap={8}>
      <div className={classes.separator}>
        <Separator />
      </div>

      <Group justify="space-between" gap={8}>
        <Text size="sm" fw={500}>
          {title}
        </Text>

        {onAdd && (
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            aria-label="Add value"
            data-testid="field-form-values-add"
            onClick={onAdd}
          >
            <PlusIcon size={16} />
          </ActionIcon>
        )}
      </Group>

      {children}
    </Stack>
  );
};

export const EditorFormValueList = ({ children }: { children: React.ReactNode }) => {
  return (
    <Stack component="ul" gap={8} className={classes.valueList}>
      {children}
    </Stack>
  );
};

export const EditorFormRemoveValueButton = ({
  index,
  onClick,
}: {
  index: number;
  onClick: () => void;
}) => {
  return (
    <ActionIcon
      variant="subtle"
      color="gray"
      size={40}
      aria-label="Remove value"
      data-testid={`field-form-values-${index}-remove`}
      onClick={onClick}
    >
      <TrashIcon size={20} />
    </ActionIcon>
  );
};
