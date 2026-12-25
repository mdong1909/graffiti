/* A badge's tones, as plain data that pure modules (row statuses, notifications) read. */

/**
 * What a badge says about its subject. Kept small on purpose: pick the closest. `asks` is something that
 * needs the viewer, `info` is an update for them, `warning` (orange) is something about to go wrong, and `danger`
 * something that did or can't be undone. Everything they can do nothing about is `neutral`.
 */
export type BadgeTone = "neutral" | "asks" | "info" | "positive" | "warning" | "danger";
