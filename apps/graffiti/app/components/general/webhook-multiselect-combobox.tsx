import { WebhookTriggerEvents } from '@graffiti/db/enums';
import { toFriendlyWebhookEventName } from '@graffiti/lib/universal/webhook/to-friendly-webhook-event-name';
import { MultiSelect } from '@graffiti/ui/primitives/multiselect';
import type { Option } from '@graffiti/ui/primitives/multiselect';

type WebhookMultiSelectComboboxProps = {
  listValues: Array<string>;
  onChange: (_values: Array<string>) => void;
};

const triggerEvents = Object.values(WebhookTriggerEvents).map((event) => ({
  value: event,
  label: toFriendlyWebhookEventName(event),
}));

export const WebhookMultiSelectCombobox = ({ listValues, onChange }: WebhookMultiSelectComboboxProps) => {
  const value = listValues.map((event) => ({
    value: event,
    label: toFriendlyWebhookEventName(event),
  }));

  const onMutliSelectChange = (options: Array<Option>) => {
    onChange(options.map((option) => option.value));
  };

  return (
    <MultiSelect
      commandProps={{
        label: 'Select triggers',
      }}
      defaultOptions={triggerEvents}
      value={value}
      onChange={onMutliSelectChange}
      placeholder="Select triggers"
      hideClearAllButton
      hidePlaceholderWhenSelected
      emptyIndicator={<p className="text-center text-sm">No triggers available</p>}
    />
  );
};
