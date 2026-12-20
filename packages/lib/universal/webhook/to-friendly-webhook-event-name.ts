export const toFriendlyWebhookEventName = (eventName: string) => {
  return eventName.replaceAll('_', '.').toLowerCase();
};
