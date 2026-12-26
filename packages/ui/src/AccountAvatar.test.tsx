import { MantineProvider } from "@mantine/core";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { AccountAvatar } from "./AccountAvatar.tsx";

const RED = "--graffiti-accent-seed:var(--mantine-color-red-6)";

const draw = (avatar: ReactNode) =>
  renderToStaticMarkup(<MantineProvider>{avatar}</MantineProvider>);

const seedIn = (markup: string) => /--graffiti-accent-seed:[^;"]+/.exec(markup)?.[0];

describe("AccountAvatar", () => {
  it("draws two people without photos in different colors, the same each time", () => {
    const priya = seedIn(draw(<AccountAvatar name="Priya Shah" />));

    expect(priya).toBeDefined();
    expect(seedIn(draw(<AccountAvatar name="Priya Shah" size={64} />))).toBe(priya);
    expect(seedIn(draw(<AccountAvatar name="Mei Lin" />))).not.toBe(priya);
  });

  it("keeps the color of someone here over their name's", () => {
    const markup = draw(<AccountAvatar name="Priya Shah" here={{ color: "red", idle: false }} />);

    expect(markup).toContain(RED);
  });

  it("stays gray when asked to, and leaves an icon's colors alone", () => {
    expect(seedIn(draw(<AccountAvatar name="Priya Shah" variant="default" />))).toBeUndefined();
    expect(seedIn(draw(<AccountAvatar name="Bot" icon={<i />} />))).toBeUndefined();
  });
});
