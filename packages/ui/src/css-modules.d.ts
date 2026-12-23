// The app's Vite build reads these; this package is type-checked on its own, without Vite's client types.
declare module "*.module.css" {
  const classes: Readonly<Record<string, string>>;
  export default classes;
}

declare module "*.css";

declare module "*.woff2?url" {
  const url: string;
  export default url;
}
