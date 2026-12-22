export type MailAddress = string | { name?: string; address: string };

export type EmailAddress = { email: string; name?: string };

export const toEmailAddress = (address: MailAddress): EmailAddress => {
  if (typeof address === "string") {
    return { email: address };
  }

  // Void's sender rejects a display name that holds an '@', and recipients added by email alone are named after their address.
  const hasUsableName = address.name && !address.name.includes("@");

  return hasUsableName
    ? { email: address.address, name: address.name }
    : { email: address.address };
};
