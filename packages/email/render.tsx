import * as ReactEmail from "@react-email/render";

import { Tailwind } from "./components";

/**
 * Flat semantic Tailwind tokens the templates use directly (`bg-primary`, `text-muted-foreground`,
 * ...). Emails can't use CSS variables, so these are concrete hex values.
 */
const EMAIL_COLORS = {
  background: "#ffffff",
  foreground: "#0f172a",
  muted: "#f1f5f9",
  "muted-foreground": "#64748b",
  primary: "#a2e771",
  "primary-foreground": "#162c07",
  secondary: "#f1f5f9",
  "secondary-foreground": "#0f172a",
  accent: "#f1f5f9",
  "accent-foreground": "#0f172a",
  destructive: "#ff0000",
  "destructive-foreground": "#f8fafc",
  warning: "#e1cb05",
  border: "#e2e8f0",
};

export const render = async (element: React.ReactNode, options?: ReactEmail.Options) => {
  return ReactEmail.render(
    <Tailwind
      config={{
        theme: {
          extend: {
            colors: EMAIL_COLORS,
          },
        },
      }}
    >
      {element}
    </Tailwind>,
    options,
  );
};
