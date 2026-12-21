const TEMPLATE_RECIPIENT_EMAIL_PLACEHOLDER_REGEX = /^recipient\.\d+@example\.com$/i;

export const isTemplateRecipientEmailPlaceholder = (email: string) => {
  return TEMPLATE_RECIPIENT_EMAIL_PLACEHOLDER_REGEX.test(email);
};
