// The fixed teaching vocabulary every course shares. Keeping it fixed is what
// makes lessons feel alike across topics: readers learn the format once.

/** The part a step plays in the lesson's story. */
export const CHAPTERS = {
  setup: { label: 'Setup', tone: 'slate' },
  problem: { label: 'Problem', tone: 'red' },
  solution: { label: 'Solution', tone: 'green' },
  technique: { label: 'Technique', tone: 'blue' },
  tradeoff: { label: 'Trade-off', tone: 'amber' },
  insight: { label: 'Insight', tone: 'violet' },
  recap: { label: 'Recap', tone: 'ink' },
};

export const CALLOUTS = {
  insight: { title: 'Key idea', icon: 'bulb' },
  tip: { title: 'Good to know', icon: 'info' },
  warn: { title: 'Watch out', icon: 'alert' },
  next: { title: 'Up next', icon: 'flag' },
};

export const LEVELS = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

export const TONES = ['slate', 'blue', 'green', 'amber', 'red', 'violet', 'teal', 'orange', 'pink', 'ink'];
