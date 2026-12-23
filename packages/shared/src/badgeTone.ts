/* A badge's tones, as plain data that pure modules (row statuses, notifications) read. */

/** What a badge says about its subject. Kept small on purpose: pick the closest. */
export type BadgeTone = "neutral" | "accent" | "info" | "positive" | "warning" | "danger";
