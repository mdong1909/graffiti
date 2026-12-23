/** Loads the page again from the server, and stays pending until the browser leaves it. */
export function reloadPage(): Promise<never> {
  window.location.reload();
  return new Promise(() => {});
}
