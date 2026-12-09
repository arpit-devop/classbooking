/** Overridable clock so tests can put "now" before or after a session. */
export const clock = { now: () => new Date() };
