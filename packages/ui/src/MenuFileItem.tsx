import { Menu } from "@mantine/core";
import type { MenuItemProps } from "@mantine/core";

/**
 * Opens the browser's file picker and gives `onPick` the file chosen, if one is. The input is
 * its own, outside React, so it's still there to hear the choice whatever closes meanwhile.
 */
function pickFile(accept: string, onPick: (file: File) => void) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = accept;
  input.hidden = true;
  input.addEventListener("cancel", () => input.remove());
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    input.remove();
    if (file) {
      onPick(file);
    }
  });
  document.body.appendChild(input);
  input.click();
}

/**
 * A menu item that opens the file picker. Mantine's `FileButton` can't be one: it draws its input
 * in the menu, which closes on the click, so by the time a file is chosen nothing hears it.
 */
export function MenuFileItem({
  accept,
  onPick,
  ...item
}: Omit<MenuItemProps, "children"> & {
  /** As a file input's: `image/png,image/jpeg`, `image/*`, `.har`. */
  accept: string;
  onPick: (file: File) => void;
  children: string;
}) {
  return <Menu.Item {...item} onClick={() => pickFile(accept, onPick)} />;
}
