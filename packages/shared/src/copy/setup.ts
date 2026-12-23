/// <reference types="fbtee/ReactTypes.d.ts" />

/**
 * Sets fbtee up for the isolate it runs in. Nothing imports it by hand: `copyPlugins` in
 * `@graffiti/tooling/vite` imports it first in every module that imports fbtee, so it runs before any
 * copy is worded, in the browser, the Worker, and tests alike. English is the only language, so
 * there are no translations to load yet.
 */
import { setupFbtee } from "fbtee";

setupFbtee({ translations: {} });
