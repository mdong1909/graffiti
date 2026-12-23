/** A mark's id as people read it: `workers-ai` → "Workers ai". */
export function iconLabel(name: string): string {
  const words = name.replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
