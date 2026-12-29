// Takes every screenshot in docs/wiki/images: the built app in demo mode, on an evening in
// October 2026. The demo shows get a few extras here (times, notes, a second Lowlands) so that
// every page has something to show, and the photos are drawn: nobody real is in them. All
// pictures have the same size, 360 by 640 with 8 clear at both sides (a phone of 390 wide, made a little smaller), so that they line up in
// rows of three.
//   VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=x npm run build
//   npm install --no-save puppeteer-core world-atlas topojson-client @fontsource/{syne,dm-mono,dm-sans,fraunces,kalam}
//   CHROME_PATH=/path/to/chrome node scripts/wiki-pictures.mjs [names…]
// Add --out=<folder> or --dist=<folder> for other places, --look to list what can be tapped.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { SAMPLE_CONCERTS, SAMPLE_SETTINGS } from '../src/lib/data.js'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2), option = name => args.find(arg => arg.startsWith(`--${name}=`))?.split('=')[1]
const out = option('out') || path.join(root, 'docs/wiki/images'), dist = option('dist') || path.join(root, 'dist')
const puppeteer = createRequire(path.join(process.env.PUPPETEER_FROM || root, 'x.js'))('puppeteer-core')
const kit = createRequire(path.join(process.env.FONTS_FROM || root, 'x.js'))
const NOW = new Date('2026-10-04T19:20:00').getTime()

const show = (id, more) => ({ ...SAMPLE_CONCERTS.find(one => one.id === id), ...more })
const part = label => ({ type: 'section', label })
const concerts = [
  show('demo-10', { date: '2026-10-16', photo: 'p/green', doorsTime: '19:00', showTime: '20:30', endTime: '22:45', ticketType: 'Standing', ticketBlock: 'Floor', ticketSeller: 'Ticketmaster', ticketOrder: 'DEMO-1016', ticketAddons: [], eveningPlans: [{ id: 'dinner', time: '17:45', label: 'Noodles with Emma' }, { id: 'meet', time: '18:45', label: 'Meet at the entrance' }] }),
  { id: 'wish-1', artist: 'Radiohead', date: '', wishlist: true, type: 'concert', venue: 'Ziggo Dome', city: 'Amsterdam', country: 'Netherlands', support: [], friends: ['Emma', 'Thomas'], merch: [], setlist: [], rating: null, notes: 'Pyramid Song again, please.', ticketSaleAt: '2026-10-09T10:00', budget: 95, genre: 'Rock' },
  { id: 'wish-2', artist: 'Yeule', date: '', wishlist: true, type: 'concert', venue: 'Melkweg', city: 'Amsterdam', country: 'Netherlands', support: [], friends: ['Sarah'], merch: [], setlist: [], rating: null, notes: '', genre: 'Electronic' },
  show('demo-6', {
    photo: 'p/violet', photoTags: [], tags: ['Cried', 'Front row'], favorite: true, rating: 5, doorsTime: '19:00', showTime: '20:30', notes: 'Emma lost a shoe during Big and found it again after Starburster. Best night of the year.',
    songOfTheNight: { name: 'I Love You', performer: '', note: 'The whole room went quiet.' }, criedSong: 'I Love You', ticketType: 'Standing', ticketAddons: ['Barricade'], merch: [{ item: 'T-shirt', price: '35' }], travelCost: 12, spot: { layout: 'runway', x: 520, y: 330, block: 'Floor', row: '' },
    setlist: ['Romance', 'Jackie Down the Line', 'Televised Mind', part('Middle of the room'), { name: 'Big', info: 'sung from the crowd' }, "A Hero's Death", 'Boys in the Better Land', 'Favourite', part('Encore'), { name: 'I Love You', cried: true }, 'Starburster'],
    supportSetlists: { 'Bar Italia': ['my little tony', 'punkt', 'Nurse!'] },
  }),
  show('demo-7', { photo: 'p/amber', favorite: true }), show('demo-1', { photo: 'p/blue', tags: ['Cried'], favorite: true }), show('demo-2', { photo: 'p/rose' }), show('demo-4', { photo: 'p/cyan' }), show('demo-5'), show('demo-3'), show('demo-9', { photo: 'p/rain', favorite: true }),
  show('demo-8', { photo: 'p/field' }),
  show('demo-8', { id: 'extra-1', artist: 'Lowlands 2025', date: '2025-08-15', endDate: '2025-08-17', photo: 'p/dusk', notes: '', rating: 4, acts: [{ name: 'Mitski', day: 1, highlight: true }, { name: 'Yeule', day: 1 }, { name: 'Faye Webster', day: 2, highlight: true }, { name: 'Stromae', day: 3 }] }),
  show('demo-8', { id: 'extra-5', artist: 'Best Kept Secret 2024', date: '2024-06-07', endDate: '2024-06-09', venue: 'Beekse Bergen', city: 'Hilvarenbeek', photo: 'p/cyan', notes: '', ticketPrice: 220, merch: [], friends: ['Emma'], acts: [{ name: 'The National', day: 1, highlight: true }, { name: 'Bar Italia', day: 2 }, { name: 'Faye Webster', day: 3 }] }),
  show('demo-3', { id: 'extra-2', date: '2026-03-12', tour: '', venue: 'Paradiso', rating: 5, photo: 'p/indigo', friends: ['Emma', 'Sarah'], support: [], notes: 'Second time, even better.' }),
  show('demo-4', { id: 'extra-3', date: '2026-05-21', tour: '', venue: 'Ancienne Belgique', city: 'Brussels', country: 'Belgium', rating: 4, photo: 'p/coral', friends: ['Sarah'], support: [], merch: [] }),
  show('demo-2', { id: 'extra-4', date: '2026-06-27', tour: '', venue: 'Ziggo Dome', rating: 4, photo: 'p/gold', friends: ['Emma', 'Thomas'], merch: [] }),
]
const settings = {
  ...SAMPLE_SETTINGS, venueInfo: { ...SAMPLE_SETTINGS.venueInfo, 'Beekse Bergen': { lat: 51.522, lng: 5.114 }, 'Ancienne Belgique': { lat: 50.8471, lng: 4.3486 } }, showTags: ['Cried', 'Front row'], defaultCountry: 'Netherlands', userName: 'Robin',
  artistInfoOverrides: { 'Fontaines D.C.': { country: 'Ireland', debutDate: '2017-05-01', albumCount: 4, actType: 'group' } }, artistPhotos: { 'Fontaines D.C.': 'p/violet', 'The National': 'p/indigo' },
  festivalExtras: { 'demo-8': { tags: { camped: true, sunny: true }, memories: { 1: 'Tent up in the dark, then straight to Kendrick.', 2: 'Slept until noon. Caroline at sunset.', 3: 'No voice left. Worth it.' }, photos: { 1: 'p/amber', 2: 'p/dusk', 3: 'p/field' }, acts: { '1|kendrick lamar': { stage: 'Alpha', time: '22:30' }, '1|the national': { stage: 'Bravo', time: '19:00' } } } },
}

// A stage, its lights and a crowd, in the colours of the night.
const nights = { violet: ['#2a1457', '#a56bff', '#ff8bd0'], green: ['#0d3b34', '#4fe0a8', '#d8ff9b'], amber: ['#5a1f0c', '#ff9a3d', '#ffe08a'], blue: ['#0c1f4f', '#5aa0ff', '#d5e9ff'], rose: ['#561036', '#ff6fa3', '#ffd0a8'], cyan: ['#073b4c', '#42d6e8', '#ffd1f0'], rain: ['#1c2740', '#8fb0d9', '#ffffff'], field: ['#6b2d5c', '#ff9f68', '#ffe3a3'], dusk: ['#3a2466', '#ff7d8a', '#ffc48a'], indigo: ['#17184d', '#7b83ff', '#ffb3ec'], coral: ['#5c1a2a', '#ff7a66', '#ffe1c4'], gold: ['#4a2f07', '#ffc53d', '#fff3c0'] }
function photo(name) {
  const [dark, light, spark] = nights[name] || nights.violet
  const beams = [120, 300, 480, 660, 840].map((x, i) => `<path d="M${x} -20L${x + (i - 2) * -110 - 90} 560L${x + (i - 2) * -110 + 90} 560Z" fill="${i % 2 ? spark : light}" opacity=".28"/>`).join('')
  const heads = Array.from({ length: 34 }, (_, i) => `<circle cx="${i * 30 - 10}" cy="${640 + (i * 37) % 46}" r="${25 + (i * 13) % 9}"/>`).join('') + [130, 330, 610, 790].map((x, i) => `<path d="M${x} 680l${i % 2 ? 26 : -22} -130" stroke="#0a0713" stroke-width="20" stroke-linecap="round"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="720" viewBox="0 0 960 720"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${dark}"/><stop offset=".72" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs><rect width="960" height="720" fill="url(#g)"/>${beams}<ellipse cx="480" cy="560" rx="420" ry="60" fill="${spark}" opacity=".55"/><g fill="#0a0713"><rect x="140" y="556" width="680" height="24" rx="6"/><circle cx="480" cy="452" r="19"/><path d="M462 474h36l7 50 14 34h-22l-17-28-17 28h-22l14-34z"/><path d="M300 512h84v46h-84zM590 500h70v58h-70z"/></g><g fill="#0a0713">${heads}<rect y="668" width="960" height="60"/></g></svg>`
}

// The app's own fonts, and a plain map drawn from country shapes: nothing is fetched while shooting.
const face = (name, id, weight, style = 'normal') => `@font-face{font-family:'${name}';font-weight:${weight};font-style:${style};src:url(data:font/woff2;base64,${fs.readFileSync(kit.resolve(`@fontsource/${id}/files/${id}-latin-${weight}-${style}.woff2`), 'base64')})}`
const fonts = [400, 600, 700, 800].map(weight => face('Syne', 'syne', weight)).join('') + [300, 400, 500].map(weight => face('DM Mono', 'dm-mono', weight)).join('') + [400, 500, 600].map(weight => face('DM Sans', 'dm-sans', weight)).join('') + face('Fraunces', 'fraunces', 600, 'italic') + face('Kalam', 'kalam', 700)
const atlas = JSON.parse(fs.readFileSync(kit.resolve('world-atlas/countries-10m.json'), 'utf8')), near = kit('topojson-client').feature(atlas, atlas.objects.countries).features.filter(land => ['Netherlands', 'Belgium', 'Germany', 'France', 'United Kingdom', 'Luxembourg', 'Denmark'].includes(land.properties.name))
const outline = near.flatMap(land => (land.geometry.type === 'Polygon' ? [land.geometry.coordinates] : land.geometry.coordinates).flat())
function tile(z, x, y) {
  const size = 256 * 2 ** z, at = ([lng, lat]) => `${((lng + 180) / 360 * size - x * 256).toFixed(1)} ${((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * size - y * 256).toFixed(1)}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#aad3df"/><path fill="#f2efe9" stroke="#b8a5c4" stroke-width="1.2" fill-rule="evenodd" d="${outline.map(ring => `M${ring.map(at).join('L')}Z`).join('')}"/></svg>`
}

// `do` lists what to tap (a CSS selector, or "=Text" for a button), or [selector, text to type].
// `card` shows an open sheet by itself; `marks` numbers what the text talks about.
export const pictures = {
  start: { signedOut: true, marks: ['input[type=email]', '=Email me a link instead', '=Use it on this device', '=Try the demo'], scroll: 330, wait: 2500 },
  shows: { do: ['=Shows'], marks: ['[aria-label="Add a show"]', '[aria-label^="Home:"]', '=Upcoming', '=Want to go'] },
  'add-choice': { do: ['=Shows', '[aria-label="Add a show"]'], marks: ['=Concert', '=Want to go', '=I have tickets', '=I went'] },
  'add-who': { do: ['=Shows', '=Fontaines D.C.', '=Edit'], marks: ['=1Who', '=✨ Auto-fill', '=Save'] },
  'add-night': { do: ['=Shows', '=Fontaines D.C.', '=Edit', '=3Night'] },
  'add-songs': { do: ['=Shows', '=Fontaines D.C.', '=Edit', '=5Songs'] },
  'setlist-edit': { do: ['=Shows', '=Fontaines D.C.', '=Edit', '=5Songs'], scroll: 430 },
  search: { do: ['=Shows', '[aria-label="Sort and filters"]', ['input', 'emma']] },
  filters: { do: ['=Shows', '[aria-label="Sort and filters"]', '=Filters'] },
  upcoming: { do: ['=Shows', '=Upcoming'] },
  'import-ai': { do: ['=Shows', '[aria-label="Add a show"]', '=Import from an AI'] },
  'import-prompt': { do: ['=Shows', '[aria-label="Add a show"]', '=Import from an AI', '=Next'] },
  'import-paste': { do: ['=Shows', '[aria-label="Add a show"]', '=Import from an AI', '=Next', '=Next'] },
  'settings-data': { do: ['=Settings', '=Data'], marks: ['=Download a backup', '=Restore a backup', '=Export a spreadsheet', '=Import from a file'] },
  'data-backup': { do: ['=Settings', '=Data', '=Download a backup'] },
  'data-export': { do: ['=Settings', '=Data', '=Export a spreadsheet'] },
  wall: { do: ['=Shows', '[aria-label="Memories"]'] },
  bands: { do: ['=Shows', '=Fest'] },
  festival: { do: ['=Shows', '=Fest', '[aria-label^="Lowlands"]', '[aria-label="Earlier year"]'] },
  'festival-memories': { do: ['=Shows', '=Fest', '[aria-label^="Lowlands"]', '[aria-label="Earlier year"]', '=Memories'] },
  night: { do: ['=Shows', '=Fontaines D.C.'] },
  setlist: { do: ['=Shows', '=Fontaines D.C.', '=Setlist'], scroll: 120 },
  memories: { do: ['=Shows', '=Fontaines D.C.', '=Memories'] },
  where: { do: ['=Shows', '=Fontaines D.C.', '[aria-label^="Show where"]'] },
  costs: { do: ['=Shows', '=Fontaines D.C.', '=Financial'] },
  next: { do: ['=Shows', '[aria-label^="Next show"]'] },
  timetable: { do: ['=Shows', '[aria-label^="Next show"]', '=Timetable'] },
  tickets: { do: ['=Shows', '[aria-label^="Next show"]', '=Tickets'], scroll: 200 },
  want: { do: ['=Shows', '=Want to go'] },
  'want-show': { do: ['=Shows', '=Want to go', '=RRadiohead'] },
  discover: { do: ['=Shows', '[aria-label="Add a show"]', '=Discover'] },
  library: { do: ['=Library'] },
  songs: { do: ['=Library', '=Songs'] },
  artist: { do: ['=Library', '=Fontaines D.C.'] },
  friend: { do: ['=Library', '=Friends', '=EEmma'] },
  venues: { do: ['=Library', '=Venues'], wait: 1500, scroll: 60 },
  board: { do: ['[aria-label^="Home:"]'] },
  year: { do: ['=Stats', '=2025'] },
  badges: { do: ['=Stats', '=Badges'] },
  story: { do: ['=Stats', '[aria-label^="Play your"]'], wait: 1500 },
  'story-top': { do: ['=Stats', '[aria-label^="Play your"]', '=Next', '=Next'], wait: 1500 },
  'story-last': { do: ['=Stats', '[aria-label^="Play your"]', '=Next', '=Next', '=Next', '=Next', '=Next', '=Next'], wait: 1500 },
  receipt: { do: ['=Shows', '=Fontaines D.C.', '=Share', '=Share'], wait: 1500 },
  collage: { do: ['=Shows', '=Fontaines D.C.', '=Share', '=🖼️Collage', '=Share'], wait: 2000 },
  sheet: { do: ['=Shows', '=Fontaines D.C.', '=Share', '=📄Setlist', '=Share'], wait: 2000 },
  settings: { do: ['=Settings'] },
  'settings-look': { do: ['=Settings', '=Look', '=›Fun'], fun: true },
  seasons: { do: ['=Settings', '=Look', '=›Fun', '=Seasons'], fun: true },
}

const sleep = ms => new Promise(done => setTimeout(done, ms))
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }
const server = http.createServer((request, response) => {
  const name = new URL(request.url, 'http://x').pathname, file = path.join(dist, name === '/' ? 'index.html' : name)
  if (!file.startsWith(dist) || !fs.existsSync(file)) { response.writeHead(404); return response.end() }
  response.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' }); response.end(fs.readFileSync(file))
})

function answer(request) {
  const url = new URL(request.url()), headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' }
  if (request.method() === 'OPTIONS') return { status: 204, headers }
  const name = url.pathname.match(/p\/(\w+)$/)?.[1]
  if (url.pathname.includes('/object/sign/') && request.method() === 'POST') return { status: 200, headers, body: JSON.stringify({ signedURL: `/object/sign/photos/p/${name}?token=x` }) }
  if (name) return { status: 200, headers: { ...headers, 'content-type': 'image/svg+xml' }, body: photo(name) }
  return { status: 200, headers, body: '[]' }
}

// In the page: finds a selector, or the last visible button or link that starts with a text.
const find = what => {
  const visible = element => element.checkVisibility?.({ checkOpacity: true }) && element.getBoundingClientRect().width > 0
  if (!what.startsWith('=')) return [...document.querySelectorAll(what)].filter(visible).at(-1)
  const clean = text => (text || '').replace(/^[^\p{L}\p{N}+]+/u, '').trim(), all = [...document.querySelectorAll('button,a,summary,[role=button],[role=tab]')].filter(visible)
  return all.filter(element => clean(element.textContent) === what.slice(1)).at(-1) || all.filter(element => clean(element.textContent).startsWith(what.slice(1))).at(-1) || all.filter(element => element.textContent.includes(what.slice(1))).at(-1)
}

async function take(browser, origin, name) {
  const { do: actions = [], marks = [], card, signedOut, scroll, wait = 700, set = {}, fun = false } = pictures[name] || {}
  const context = await browser.createBrowserContext(), page = await context.newPage()
  page.setDefaultTimeout(9000)
  await page.setViewport({ width: 390, height: 693, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.emulateTimezone('Europe/Amsterdam')
  await page.setBypassServiceWorker(true)
  await page.setRequestInterception(true)
  page.on('request', request => {
    if (request.url().startsWith(origin) || request.url().startsWith('data:') || request.url().startsWith('blob:')) return request.continue()
    if (request.url().includes('fonts.googleapis')) return request.respond({ status: 200, contentType: 'text/css', body: fonts })
    const spot = request.url().match(/tile\.openstreetmap\.org\/(\d+)\/(\d+)\/(\d+)/)
    if (spot) return request.respond({ status: 200, contentType: 'image/svg+xml', body: tile(...spot.slice(1).map(Number)) })
    if (request.url().includes('.supabase.co/')) return request.respond(answer(request))
    return request.abort()
  })
  await page.evaluateOnNewDocument((now, stored, looking) => {
    const Real = Date, shift = now - Real.now()
    window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + shift])) } static now() { return Real.now() + shift } }
    for (const [key, value] of Object.entries(stored)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value))
    window.sqFind = (0, eval)(`(${looking})`)
  }, NOW, {
    ...(signedOut ? {} : { guest_mode: 'true', guest_concerts: concerts, guest_settings: { ...settings, ...set } }), 'settracker.layout.v2': '1', 'settracker.fun.v1': { animations: fun, haptics: fun, celebrations: fun, seasonal: fun, mood: true }, last_seen_version: JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version,
  }, find.toString())
  await page.goto(origin, { waitUntil: 'networkidle2' })
  await page.evaluate(() => document.fonts.ready)
  await sleep(500)
  await page.evaluate(() => { for (const label of ['Dismiss guest banner', 'Close tour']) document.querySelector(`[aria-label="${label}"]`)?.click() })
  await sleep(300)
  for (const action of actions) {
    const [what, text] = [].concat(action)
    const handle = await page.waitForFunction(target => window.sqFind(target), {}, what).catch(() => { throw new Error(`cannot find ${what}`) })
    if (text) await handle.evaluate((field, value) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value').set.call(field, value); field.dispatchEvent(new Event('input', { bubbles: true })) }, text)
    else await handle.evaluate(element => element.click())
    await sleep(600)
  }
  await sleep(wait)
  if (args.includes('--look')) console.log(name, await page.evaluate(() => [...document.querySelectorAll('button,a,summary,[role=tab],[role=button],input,textarea,select')].filter(element => element.checkVisibility() && element.getBoundingClientRect().width).map(element => (element.getAttribute('aria-label') || element.textContent || element.placeholder || element.tagName).trim().slice(0, 45)).join(' | ')))
  if (scroll) { await page.evaluate(top => { for (const element of [document.scrollingElement, ...document.querySelectorAll('*')]) if (element.scrollHeight > element.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(element).overflowY)) element.scrollTop = top; scrollTo(0, top) }, scroll); await sleep(400) }
  await page.evaluate(() => document.activeElement?.blur())
  await page.addStyleTag({ content: '*{caret-color:transparent!important}::-webkit-scrollbar{display:none}' })
  const missing = await page.evaluate(targets => targets.filter((target, index) => {
    const element = window.sqFind(target)
    if (!element) return true
    const box = element.getBoundingClientRect(), left = Math.max(3, box.left - 3), top = Math.max(3, box.top - 3), right = Math.min(innerWidth - 3, box.right + 3), bottom = Math.min(innerHeight - 3, box.bottom + 3)
    const layer = document.createElement('div')
    layer.innerHTML = `<i style="position:fixed;box-sizing:border-box;left:${left}px;top:${top}px;width:${right - left}px;height:${bottom - top}px;border:2px solid #ffb648;border-radius:10px;z-index:99998"></i><b style="position:fixed;left:${Math.max(2, left - 7)}px;top:${Math.max(2, top - 9)}px;width:18px;height:18px;border-radius:50%;background:#ffb648;color:#2a2420;font:700 11px/18px sans-serif;text-align:center;z-index:99999">${index + 1}</b>`
    ;(document.querySelector('dialog[open]') || document.body).append(layer)
    return false
  }), marks)
  if (missing.length) throw new Error(`cannot mark ${missing}`)
  const clip = await page.evaluate(selector => {
    if (!selector) return { x: 0, y: scrollY, width: 390, height: 693 }
    const box = window.sqFind(selector).getBoundingClientRect(), x = Math.max(0, box.left), y = Math.max(0, box.top)
    return { x, y: y + scrollY, width: Math.min(390, box.right) - x, height: Math.min(innerHeight, box.bottom) - y }
  }, card)
  const shot = await page.screenshot({ clip, encoding: 'base64', captureBeyondViewport: false }), frame = await context.newPage(), size = card ? Math.min(324 / clip.width, 600 / clip.height) : 360 / 390
  await frame.setViewport({ width: 376, height: 640, deviceScaleFactor: 2 })
  await frame.setContent(`<style>*{margin:0;box-sizing:border-box}div{position:relative;width:360px;height:640px;margin:0 8px;display:grid;place-items:center;border-radius:22px;overflow:hidden;background:linear-gradient(166deg,#1b1236 0 34%,#2c1d55 34.1% 66%,#46307c 66.1%)}img{width:${clip.width * size}px;height:${clip.height * size}px;${card ? 'border-radius:18px;box-shadow:0 10px 30px #0008' : ''}}div:after{content:"";position:absolute;inset:0;border:1.5px solid #4a3f78;border-radius:22px}</style><div><img src="data:image/png;base64,${shot}"></div>`)
  await sleep(150)
  fs.writeFileSync(path.join(out, `${name}.png`), await frame.screenshot({ omitBackground: true }))
  await context.close()
}

await new Promise(done => server.listen(0, '127.0.0.1', done))
const origin = `http://127.0.0.1:${server.address().port}`, names = args.filter(arg => !arg.startsWith('--')), queue = names.length ? names : Object.keys(pictures)
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true })
fs.mkdirSync(out, { recursive: true })
await Promise.all([1, 2, 3, 4].map(async () => { for (let name; (name = queue.shift());) await take(browser, origin, name).catch(error => { console.error(`${name}: ${error.message}`); process.exitCode = 1 }) }))
await browser.close(); server.close()
