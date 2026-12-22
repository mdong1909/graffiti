import backgroundPattern from '@graffiti/assets/images/background-pattern.png';
import type { ReactNode } from 'react';

import classes from '../../src/components/general/unauthenticated-layout.module.css';

export default function UnauthenticatedLayout({ children }: { children: ReactNode }) {
  return (
    <main className={classes.main}>
      <div className={classes.content}>
        <div className={classes.pattern}>
          <img src={backgroundPattern} alt="background pattern" className={classes.patternImage} />
        </div>

        <div className={classes.page}>{children}</div>
      </div>
    </main>
  );
}
