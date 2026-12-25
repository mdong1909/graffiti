import { readdirSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { getGravityShotSrc, GRAVITY_AREAS, GRAVITY_DEVICES, GRAVITY_SCHEMES } from "./screens";

const PICTURES = new URL("../../public/gravity/", import.meta.url);

describe("GRAVITY_AREAS", () => {
  it("lists exactly the screens that have every picture", () => {
    const listed = GRAVITY_AREAS.flatMap(({ screens }) =>
      screens.flatMap(({ slug }) =>
        GRAVITY_DEVICES.flatMap(({ device }) =>
          GRAVITY_SCHEMES.map((scheme) => getGravityShotSrc(slug, device, scheme)),
        ),
      ),
    );

    expect(listed.toSorted()).toEqual(
      readdirSync(PICTURES)
        .map((file) => `/gravity/${file}`)
        .toSorted(),
    );
  });
});
