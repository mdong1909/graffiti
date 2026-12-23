/** The first word of someone's full name, for copy that names them as a friend would: "Maya’s". */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}
