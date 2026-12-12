// Writes README.md from the site's data (tools/site/assets/winch.js), tools/readme.json and
// the pictures tools/render.mjs drew into assets/d/.
//   node tools/render.mjs && node tools/build-readme.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'tools', 'site', 'assets', 'winch.js'), 'utf8');
const W = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
const layout = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'readme.json'), 'utf8'));
const SITE = 'https://revsies.dev/';

const BYID = {};
W.sections.forEach(s => s.items.forEach(it => { BYID[it.id] = it; }));
const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
for (const f of fs.readdirSync(path.join(ROOT, 'assets', 'd'))) if (!f.endsWith('.webp')) throw new Error(`unexpected ${f}`);
const pic = name => {
  if (!fs.existsSync(path.join(ROOT, 'assets', 'd', `${name}.webp`))) throw new Error(`no assets/d/${name}.webp: run tools/render.mjs`);
  return `assets/d/${name}.webp`;
};
const themed = (stem, alt) => `<picture><source media="(prefers-color-scheme: dark)" srcset="${pic(`${stem}-dark`)}"><img src="${pic(`${stem}-light`)}" alt="${attr(alt)}" width="100%"></picture>`;
const href = it => it.live || it.code;
const alt = it => `${it.name}${it.stars ? `, ${it.stars} stars` : ''}: ${it.line}`;
const tile = it => `<a href="${href(it)}"><img src="${pic(it.id)}" alt="${attr(alt(it))}" width="100%"></a>`;

/* a row of three: one large card beside two wide ones, the large card on alternate sides */
function rows(id, list) {
  if (id === 'games') {
    return '<table>\n' + list.map(r => `<tr>${r.map(pid => `<td width="33%" valign="top">${tile(BYID[pid])}</td>`).join('')}</tr>`).join('\n') + '\n</table>';
  }
  const out = [];
  let big = 0;
  for (const r of list) {
    const [a, b, c] = r.map(pid => BYID[pid]);
    if (r.length === 3) {
      const L = `<td width="50%" rowspan="2" valign="top">${tile(a)}</td>`, first = `<td width="50%" valign="top">${tile(b)}</td>`;
      out.push(`<tr>${big++ % 2 === 0 ? L + first : first + L}</tr>`);
      out.push(`<tr><td valign="top">${tile(c)}</td></tr>`);
    } else {
      out.push(`<tr>${r.map(pid => `<td width="50%" valign="top">${tile(BYID[pid])}</td>`).join('')}</tr>`);
    }
  }
  return '<table>\n' + out.join('\n') + '\n</table>';
}
const sources = ids => `<sub>Code: ${ids.map(pid => `<a href="${BYID[pid].code}">${BYID[pid].name}</a>`).join(' &nbsp;·&nbsp; ')}</sub>`;

const stars = W.stats.find(s => /stars/.test(s[1]))?.[0];
const parts = [
  `<a href="${SITE}">${themed('head', W.line)}</a>`,
  '',
  '<p>'
    + `<a href="${SITE}">revsies.dev</a> &nbsp;·&nbsp; `
    + '<a href="https://modrinth.com/plugin/betterenderchests">Modrinth</a> &nbsp;·&nbsp; '
    + '<a href="https://github.com/theprodogy?tab=repositories">All repositories</a>'
    + '</p>',
  '',
  `<a href="${SITE}"><img src="${pic('hero')}" alt="${attr(`${W.sections.map(s => `${s.title} ${s.items.length}`).join(', ')}. ${stars} stars on GitHub.`)}" width="100%"></a>`,
];

for (const [id, list] of Object.entries(layout.sections)) {
  const s = W.sections.find(x => x.id === id);
  const ids = list.flat();
  parts.push('', '<br>', '', themed(`s-${id}`, `${s.title}. ${s.line}`), '', rows(id, list), '', sources(ids));
  if (id === 'games') {
    const also = W.sections.find(x => x.id === 'also');
    if (also) parts.push('', `<sub>Experiments: ${also.items.map(it => `<a href="${href(it)}">${it.name}</a>`).join(' · ')}</sub>`);
  }
}
parts.push('', '<br>', '', `<sub>More at <a href="${SITE}">revsies.dev</a>.</sub>`, '');

const missing = Object.keys(BYID).filter(pid => !Object.values(layout.sections).flat(2).includes(pid) );
if (missing.length) throw new Error(`not placed in tools/readme.json: ${missing.join(', ')}`);

const README = parts.join('\n');
fs.writeFileSync(path.join(ROOT, 'README.md'), README, { encoding: 'utf8' });
console.log(`README.md: ${README.length} chars`);
