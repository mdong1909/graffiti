/// <reference types="vite/client" />

// The Cloudflare Vite plugin turns a `.wasm?module` import into a compiled `WebAssembly.Module`.
declare module "*.wasm?module" {
  const wasmModule: WebAssembly.Module;
  export default wasmModule;
}
