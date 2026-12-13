// The site: one anycourse website that teaches many subjects. Each subject lives in
// its own folder, content/<subject>/ (subject.js, lessons/, pages/, facts/), and is
// listed here in the order the home page shows it. The imports are static, so the
// production build bundles every outline into the app and nothing waits on a fetch.
// `npm run new-subject -- <id> "<Title>"` adds a subject here.

import * as caching from './caching/subject.js';
import * as kafka from './kafka/subject.js';
import * as gcp from './gcp/subject.js';
import * as k8s from './k8s/subject.js';
import * as databases from './databases/subject.js';
import * as unix from './unix/subject.js';
import * as ucp from './ucp/subject.js';

export const meta = {
  id: 'anycourse', // storage namespace: progress is saved as anycourse:<subject>/<lesson>
  title: 'anycourse',
  tagline: 'step by step', // shown after the title in the top bar: "anycourse, step by step"
  url: 'https://anycourse.tko.ventures/', // where the site is published: links shared on social media show its banners (npm run banners)
  hero: {
    eyebrow: 'Interactive courses',
    title: 'Technical ideas, one step at a time',
    // HTML allowed. The engine appends the number of subjects and lessons.
    text: 'Every idea is a diagram you step through: a problem shows up, something changes, and you watch the requests and numbers respond.',
  },
  // logo: '<svg class="logo" width="28" height="28" viewBox="0 0 32 32">…</svg>',  // optional
};

export const subjects = [kafka, gcp, k8s, caching, databases, unix, ucp];
