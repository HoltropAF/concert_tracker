// * Friendly copy variants. The app has no translation layer (every string is inline
// * English), so the extra wording lives in this one file instead of being scattered.
// * `playful()` only swaps messages it knows; errors and anything else pass through.

const VARIANTS = {
  'Show saved': ['Show saved', 'Saved. Good night, logged.', 'Saved. One more for the books.', 'Noted in the log.'],
  'Settings saved': ['Settings saved', 'All set. Settings saved.', 'Saved. Looking good.'],
  'Show deleted': ['Show deleted', 'Show removed.', 'Gone from the log.'],
  'Copied share text': ['Copied share text', 'Copied. Go brag a little.', 'Copied, ready to share.'],
  'Image downloaded': ['Image downloaded', 'Image saved. Frame it.', 'Image downloaded'],
}

export function playful(message, pick = Math.random) {
  const options = VARIANTS[message]
  if (!options) return message
  return options[Math.min(options.length - 1, Math.floor(pick() * options.length))]
}

const LOADING = ['Warming up the amps…', 'Finding your seat…', 'Tuning up…', 'Checking the setlist…']
export function loadingLine(pick = Math.random) {
  return LOADING[Math.min(LOADING.length - 1, Math.floor(pick() * LOADING.length))]
}

export const UNDO_LINES = { removed: 'Removed', undone: 'Back in the log.' }
export const EGG_LINES = {
  afterglow: 'You found a secret: the Afterglow colour is now in Theme & colors.',
  afterglowAgain: 'Afterglow is already yours. Find it in Theme & colors.',
  konami: 'Up, up, down, down… encore!',
  logo: 'Hey, you found me.',
}
export const CELEBRATION_LINES = {
  summary: n => `You already earned ${n} milestone${n === 1 ? '' : 's'}.`,
  single: label => `Milestone: ${label}!`,
}

export const SEASON_LINES = {
  newyear: 'Happy New Year! Here is to more good nights.',
  kingsday: 'Fijne Koningsdag!',
  sinterklaas: 'Fijne Sinterklaasavond!',
  birthday: age => age && age > 0 ? `Happy birthday! ${age} years of good nights.` : 'Happy birthday! Have a good night.',
  egg: 'You found the Easter egg! The Afterglow colour is yours.',
  eggAgain: 'You found this year’s egg already.',
}
