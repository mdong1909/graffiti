import type { TWebhookDocumentEventType } from '@graffiti/lib/types/webhook-event';
import { isWebhookDocumentEventType, WEBHOOK_DOCUMENT_EVENT_TYPES } from '@graffiti/lib/types/webhook-event';
import { MultiSelect } from '@graffiti/ui/primitives/multiselect';
import type { Option } from '@graffiti/ui/primitives/multiselect';
import { Text } from '@mantine/core';

type WebhookMultiSelectComboboxProps = {
  listValues: Array<TWebhookDocumentEventType>;
  onChange: (_values: Array<TWebhookDocumentEventType>) => void;
};

const eventOptions = WEBHOOK_DOCUMENT_EVENT_TYPES.map((event) => ({
  value: event,
  label: event,
}));

export const WebhookMultiSelectCombobox = ({ listValues, onChange }: WebhookMultiSelectComboboxProps) => {
  const value = listValues.map((event) => ({
    value: event,
    label: event,
  }));

  const onMutliSelectChange = (options: Array<Option>) => {
    onChange(options.flatMap(({ value }) => (isWebhookDocumentEventType(value) ? [value] : [])));
  };

  return (
    <MultiSelect
      commandProps={{
        label: 'Select events',
      }}
      defaultOptions={eventOptions}
      value={value}
      onChange={onMutliSelectChange}
      placeholder="Select events"
      hideClearAllButton
      hidePlaceholderWhenSelected
      emptyIndicator={
        <Text size="sm" ta="center">
          No events available
        </Text>
      }
    />
  );
};
