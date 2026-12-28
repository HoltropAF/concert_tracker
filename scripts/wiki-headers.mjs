// Draws the header of each wiki page: the ticket, with something from the stage.
//   npm install --no-save puppeteer-core @fontsource/syne @fontsource/dm-mono
//   CHROME_PATH=/path/to/chrome node scripts/wiki-headers.mjs
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), need = createRequire(path.join(process.env.PUPPETEER_FROM || root, 'x.js')), fonts = createRequire(path.join(process.env.FONTS_FROM || root, 'x.js'))
const puppeteer = need('puppeteer-core')
const font = (name, file) => `@font-face{font-family:${name};font-weight:700;src:url(data:font/woff2;base64,${fs.readFileSync(fonts.resolve(file), 'base64')})}`
const css = `<style>*{margin:0}svg{display:block}${font('Syne', '@fontsource/syne/files/syne-latin-800-normal.woff2').replace('700', '800')}${font('Mono', '@fontsource/dm-mono/files/dm-mono-latin-400-normal.woff2').replace('700', '400')}</style>`
const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="340" viewBox="0 0 1600 340"><defs><clipPath id="r"><rect width="1600" height="340" rx="36"/></clipPath></defs><g clip-path="url(#r)">${body}</g></svg>`

const logo = `data:image/png;base64,${fs.readFileSync(path.join(root, 'public/icon-192.png'), 'base64')}`, P='#a78bfa', L='#e0dcff', K='#f472b6', B='#60a5fa';

// Title in two parts, line, and the drawing on the stage.
const pages = {
 using:['Using','the app','From your first show to a whole log',`<rect x="-26" y="-226" width="52" height="96" rx="26" fill="${L}"/><path d="M-26-196h52M-26-176h52M-26-156h52" stroke="#8f86c4" stroke-width="5"/><path d="M-50-168v14a50 50 0 0 0 100 0v-14M0-104V-10" fill="none" stroke="${P}" stroke-width="11" stroke-linecap="round"/><path d="M-50 0H50" stroke="${P}" stroke-width="13" stroke-linecap="round"/>`],
 features:['Fea','tures','Every tab, from setlist to souvenir',`<path d="M-150-232L-76 0H-10ZM150-232L76 0H10Z" fill="${P}" opacity=".34"/><path d="M0-240L-46 0H46Z" fill="${K}" opacity=".34"/><path d="M-170-236H170" stroke="${L}" stroke-width="9" stroke-linecap="round"/><g fill="${L}"><circle cx="-148" cy="-226" r="15"/><circle cx="0" cy="-226" r="15"/><circle cx="148" cy="-226" r="15"/></g><rect x="-150" y="-22" width="300" height="22" rx="6" fill="${P}"/><g fill="#14121f" stroke="${P}" stroke-width="0"><circle cx="-90" cy="0" r="22"/><circle cx="-30" cy="-4" r="24"/><circle cx="34" cy="0" r="22"/><circle cx="92" cy="-3" r="23"/></g>`],
 troubleshooting:['Trouble','shooting','When the sound cuts out',`<rect x="-104" y="-196" width="208" height="196" rx="16" fill="#2c2647" stroke="${P}" stroke-width="7"/><circle cx="0" cy="-78" r="54" fill="#14121f" stroke="${L}" stroke-width="7"/><circle cx="0" cy="-78" r="18" fill="${P}"/><circle cx="-56" cy="-164" r="10" fill="${K}"/><path d="M-24-164h84" stroke="${L}" stroke-width="7" stroke-linecap="round"/><path d="M104-40c70 0 20 40 74 40" fill="none" stroke="${B}" stroke-width="9" stroke-linecap="round"/><path d="M28-128l-34 44h30l-26 42" fill="none" stroke="${K}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`],
 setup:['Setup ','guide','A stage of your own',`<path d="M-140 0V-206H140V0" fill="none" stroke="${L}" stroke-width="11"/><path d="M-140-206L-70-150M140-206L70-150" stroke="${L}" stroke-width="7"/><path d="M0-206L-74-30H74Z" fill="${P}" opacity=".32"/><rect x="-164" y="-30" width="328" height="30" rx="6" fill="${P}"/><rect x="-116" y="-104" width="50" height="74" rx="7" fill="#2c2647" stroke="${K}" stroke-width="5"/><circle cx="-91" cy="-62" r="13" fill="${K}"/><rect x="66" y="-104" width="50" height="74" rx="7" fill="#2c2647" stroke="${K}" stroke-width="5"/><circle cx="91" cy="-62" r="13" fill="${K}"/><path d="M0-32v-68M0-104l16-12" stroke="${L}" stroke-width="7" stroke-linecap="round"/>`],
 developer:['Developer ','guide','Behind the mixing desk',`<rect x="-156" y="-190" width="312" height="190" rx="18" fill="#2c2647" stroke="${P}" stroke-width="7"/>${[-108,-54,0,54,108].map((x,i)=>`<path d="M${x}-120V-26" stroke="#5b5288" stroke-width="7" stroke-linecap="round"/><rect x="${x-17}" y="${[-70,-108,-54,-92,-78][i]}" width="34" height="20" rx="6" fill="${[P,K,B,P,K][i]}"/><circle cx="${x}" cy="-154" r="12" fill="none" stroke="${L}" stroke-width="5"/>`).join('')}`],
};
const draw = ([a,b,l,d])=>svg(`<defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#1e1a33"/><stop offset="1" stop-color="#110e1a"/></linearGradient><mask id="n"><rect width="1600" height="340" fill="#fff"/><circle cx="286" cy="0" r="26"/><circle cx="286" cy="340" r="26"/></mask></defs><g mask="url(#n)"><rect width="1600" height="340" fill="url(#g)"/><image href="${logo}" x="68" y="93" width="154" height="154" clip-path="inset(0 round 34px)"/><path d="M286 48V300" stroke="#5b5288" stroke-width="5" stroke-dasharray="1 15" stroke-linecap="round"/><text x="346" y="176" font-size="${(a+b).length>14?62:(a+b).length>13?64:80}" font-family="Syne" font-weight="800" fill="#e0dcff" letter-spacing="-2" xml:space="preserve">${a}${a==='Using'?' ':''}<tspan fill="#a78bfa">${b}</tspan></text><text x="350" y="240" font-size="34" font-family="Mono" fill="#aaa2d6">${l}</text><g transform="translate(1400 288) scale(.94)">${d}</g></g>`);

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true })
const page = await browser.newPage()
await page.setViewport({ width: 1600, height: 340 })
for (const [name, header] of Object.entries(pages)) {
  await page.setContent(css + draw(header))
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: path.join(root, `docs/wiki/images/header-${name}.png`), omitBackground: true })
}
await browser.close()
