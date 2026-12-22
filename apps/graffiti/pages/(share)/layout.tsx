import type { ReactNode } from "react";

import classes from "~/tools/esignature/documents/share-layout.module.css";

export default function ShareLayout({ children }: { children: ReactNode }) {
  return (
    <main className={classes.main}>
      <div className={classes.content}>{children}</div>
    </main>
  );
}
