import { useRouter } from '@void/react';
import type { ReactNode } from 'react';
import { useEffect, useLayoutEffect, useRef } from 'react';

import classes from './settings-layout-shell.module.css';

export type SettingsLayoutShellProps = {
  sidebar: ReactNode;
  mobileSidebar: ReactNode;
  children: ReactNode;

  /**
   * `wide` suits pages of tables and charts: a narrower sidebar, less padding and a wider
   * content column.
   */
  width?: 'default' | 'wide';

  /**
   * Makes the content pane a size container, so content can fit itself to the visible pane with
   * `cqh` units (`vh` also counts the header and banners above it).
   */
  isSizeContainer?: boolean;
};

/**
 * The sidebar and internally scrolling content pane shared by the settings and admin layouts.
 *
 * Only fills the viewport when its route sets `layoutMode: 'settings'` in its `handle`, which is
 * what makes the parent layouts render a full-height flex column for it to grow into.
 */
export const SettingsLayoutShell = ({
  sidebar,
  mobileSidebar,
  width = 'default',
  isSizeContainer = false,
  children,
}: SettingsLayoutShellProps) => {
  const router = useRouter();
  const locationKey = router.url.href;
  const pathname = router.path;

  const contentPaneRef = useRef<HTMLElement>(null);

  const scrollPositionsRef = useRef(new Map<string, number>());
  const currentLocationKeyRef = useRef(locationKey);
  const currentPathnameRef = useRef(pathname);
  const isPopRef = useRef(false);

  useEffect(() => {
    const contentPane = contentPaneRef.current;

    if (!contentPane) {
      return;
    }

    const onScroll = () => {
      scrollPositionsRef.current.set(currentLocationKeyRef.current, contentPane.scrollTop);
    };

    const onPopState = () => {
      isPopRef.current = true;
    };

    contentPane.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('popstate', onPopState);

    return () => {
      contentPane.removeEventListener('scroll', onScroll);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  // The pane scrolls instead of the window, so the router's scroll restoration never reaches it.
  // This mirrors it: back/forward returns to the URL's saved position and a path change starts at
  // the top. The Void router exposes neither history keys nor push versus replace, so positions are
  // kept per URL and a query-only change (pagination, debounced search boxes) keeps its position.
  // A layout effect, so the URL changes before the browser reports the new page's scroll, which
  // would otherwise overwrite the previous URL's saved position.
  useLayoutEffect(() => {
    const contentPane = contentPaneRef.current;

    if (!contentPane || currentLocationKeyRef.current === locationKey) {
      return;
    }

    const isPathChange = currentPathnameRef.current !== pathname;
    const isPop = isPopRef.current;

    currentLocationKeyRef.current = locationKey;
    currentPathnameRef.current = pathname;
    isPopRef.current = false;

    if (isPop) {
      contentPane.scrollTo(0, scrollPositionsRef.current.get(locationKey) ?? 0);
      return;
    }

    if (isPathChange) {
      contentPane.scrollTo(0, 0);
    }
  }, [locationKey, pathname]);

  return (
    <div className={classes.root} data-width={width}>
      <aside className={classes.sidebar}>
        <div className={classes.sidebarInner}>
          <div className={classes.desktopSidebar}>{sidebar}</div>
          <div className={classes.mobileSidebar}>{mobileSidebar}</div>
        </div>
      </aside>

      <main ref={contentPaneRef} className={classes.main} data-size-container={isSizeContainer}>
        <div className={classes.content} data-testid="settings-content">
          {children}
        </div>
      </main>
    </div>
  );
};
