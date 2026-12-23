/**
 * The design language's code in the packages it shares with older code. It came in with its own style and
 * with parts nothing uses yet, so lint skips it and knip lets its exports be. Remove a path once its files
 * follow this repo's rules.
 */
export const DESIGN_LANGUAGE_PATHS = [
  "packages/charts/src/**",
  "packages/shell/src/**",
  "packages/client/src/{arrange,cloudflare-access,conversations,csp,demo,errors,fate,loading,long-list,markdown,motion,people,presence,realtime,sketches,upload}/**",
  "packages/client/src/{*[A-Z]*,find.ts,phone.ts,settling.ts}",
  "packages/shared/src/{admin,arrange,cache,cloudflare-access,connect,conversations,copy,csp,demo,events,fate,feedback,format,git,lines,long-list,markdown,people,policy,presence,review,schedules,search,shell,shortcuts,sketches,theme,time,upload,whats-new}/**",
  "packages/shared/src/{*[A-Z]*,access.ts,addresses.ts,choice.ts,copy.ts,dom.ts,errors/browser.ts,errors/describe.ts,form.ts,initials.ts,links.ts,permalinks.ts,priority.ts,reactions.ts,redaction.ts,tip.ts,zoom.ts}",
];
