// Writes the pages of docs/wiki into a checkout of the GitHub wiki:
//   node scripts/wiki.mjs ../concert_tracker.wiki
// A wiki names its pages with spaces and shows that name as the title. Links are written
// out in full, because a relative one breaks on the wiki's front page. The pictures come from
// this repository, so the wiki is text only and can also be pasted in by hand. Each is asked
// for by the commit that last changed it: by branch name, GitHub and browsers keep showing an
// old copy after a picture has changed.
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const from = path.join(root, 'docs/wiki'), to = process.argv[2]
const SITE = 'https://github.com/HoltropAF/concert_tracker', REPO = `${SITE}/blob/main/`
if (!to || !fs.existsSync(path.join(to, '.git'))) { console.error('Give the folder of a checkout of the wiki.'); process.exit(1) }

const picture = (file) => `${SITE}/raw/${execFileSync('git', ['log', '-1', '--format=%H', '--', file], { cwd: root, encoding: 'utf8' }).trim() || 'main'}/${file}`

const pages = fs.readdirSync(from).filter((name) => name.endsWith('.md'))
for (const name of pages) {
  const text = fs.readFileSync(path.join(from, name), 'utf8')
    .replace(/^# .+\n+/, '')
    .replace(/\]\(\.\.\/(?!\.\.)/g, `](${REPO}docs/`)
    .replace(/\]\(\.\.\/\.\.\//g, `](${REPO}`)
    .replace(/(\]\(|href=")([A-Z][A-Za-z-]+)\.md(#[\w-]+)?(?=[)"])/g, (_, start, page, part = '') => `${start}${SITE}/wiki/${page}${part}`)
    .replace(/src="\.\.\/([^"]+)/g, (_, file) => `src="${picture(`docs/${file}`)}`)
  const online = text.replace(/images\/([\w-]+\.(?:png|svg))/g, (_, file) => picture(`docs/wiki/images/${file}`))
  const missing = [...text.matchAll(/images\/([\w-]+\.(?:png|svg))/g)].map((found) => found[1]).filter((image) => !fs.existsSync(path.join(from, 'images', image)))
  if (missing.length) { console.error(`${name} shows pictures that are not there: ${missing.join(', ')}`); process.exit(1) }
  fs.writeFileSync(path.join(to, name.startsWith('_') ? name : name.replace(/-/g, ' ')), online)
}
console.log(`${pages.length} pages written`)
