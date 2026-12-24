/** `desktop` at the page's width, `phone` at a phone's, `text` the plain-text version. */
export type EmailView = "desktop" | "phone" | "text";

export const parseEmailView = (value: string | undefined): EmailView =>
  value === "phone" || value === "text" ? value : "desktop";

export const getEmailHref = (slug: string, view: EmailView) =>
  view === "desktop" ? `/emails/${slug}` : `/emails/${slug}?view=${view}`;
