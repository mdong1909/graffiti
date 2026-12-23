import classes from "./phone-preview.module.css";

/**
 * A sketch in a window as narrow as a phone. It is a frame rather than a narrow box because the
 * components' phone styles follow the window's width, so only a real one shows them and the tab bar.
 */
export const PhonePreview = ({ href, title }: { href: string; title: string }) => (
  <div className={classes.stage}>
    {/* oxlint-disable-next-line react/iframe-missing-sandbox -- The frame shows this app's own page, which needs its scripts and origin. */}
    <iframe className={classes.phone} src={`${href}?view=bare`} title={`${title} on a phone`} />
  </div>
);
