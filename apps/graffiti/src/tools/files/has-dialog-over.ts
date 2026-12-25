/**
 * Whether a dialog is open over the file's panel, which is one itself. Signing's dialogs keep that to themselves, so
 * the page is asked: a click, Esc or an arrow key there isn't meant for the panel.
 */
export const hasDialogOver = () =>
  document.querySelectorAll("[role='dialog'][aria-modal='true']").length > 1;
