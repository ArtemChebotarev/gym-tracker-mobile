// The App Store rating prompt (GT-245, 11 · Promotion & Launch): what the app remembers about the
// times it asked. Neither store tells an app whether the user rated it, or even whether the system
// dialog appeared — iOS quietly drops a request beyond its own three a year — so this is the app's
// side of the count only: how often *it* asked, and when.

/** What the app has asked so far. A fresh install has asked nothing. */
export type ReviewPromptState = {
  /** How many times the app has asked the system for the dialog. */
  count: number;
  /** When it last asked, UTC ISO. Absent until the first time. */
  lastAt?: string;
  /** The app version (`1.1.0`) it last asked in. Absent until the first time. */
  lastVersion?: string;
};

/** Nothing asked yet: a fresh install, and a settings row that predates the prompt. */
export const NO_REVIEW_PROMPT: ReviewPromptState = { count: 0 };

/** After this many requests the app stops asking; `Rate the app` stays for whoever wants it. */
export const MAX_REVIEW_PROMPTS = 3;

/** The least time between two requests, in days. */
export const REVIEW_PROMPT_INTERVAL_DAYS = 120;
