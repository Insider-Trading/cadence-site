import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
const css = readFileSync(new URL('styles.css', root), 'utf8');
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
const section = id => html.match(new RegExp(`<(section|footer)[^>]*id="${id}"[\\s\\S]*?</\\1>`))?.[0] ?? '';
const release = 'https://github.com/Insider-Trading/cadence-site/releases';

const verse = [
  'I sit with this, pick at it, get specific with the rhythm and',
  'Shift the stress, trim excess, give the sentence room to breathe,',
  'Write it then recite it, if I choke then I revise it,',
  'Make it sound like I just said it, even if it took all night.',
];
const families = {
  c: ['sit', 'pick', 'specific', 'rhythm', 'Shift', 'trim', 'give'],
  o: ['get', 'stress', 'excess', 'sentence', 'said'],
  p: ['breathe', 'even'],
  v: ['Write', 'recite', 'revise', 'like', 'night'],
};

test('owner verse and its 19 engine marks stay intact', () => {
  const block = html.match(/<div class="verse" id="hero-verse">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(block, 'hero verse exists');
  const lines = [...block.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m => m[1].replace(/<[^>]*>/g, ''));
  assert.deepEqual(lines, verse);
  const marks = [...block.matchAll(/<mark class="([copv])">([^<]+)<\/mark>/g)];
  assert.equal(marks.length, 19);
  for (const [family, words] of Object.entries(families)) {
    assert.deepEqual(marks.filter(m => m[1] === family).map(m => m[2]), words, family);
  }
});

test('downloads point at one published version and say which one', () => {
  const versions = new Set([...html.matchAll(/releases\/(?:download|tag)\/v(\d+\.\d+\.\d+)\//g), ...html.matchAll(/releases\/tag\/v(\d+\.\d+\.\d+)"/g)].map(m => m[1]));
  assert.equal(versions.size, 1, 'every release link uses the same version');
  const [v] = versions;
  assert.match(html, new RegExp(`data-download="windows" href="${release}/download/v${v}/Cadence_${v}_x64-setup\\.exe"`));
  assert.match(html, new RegExp(`data-download="android" href="${release}/download/v${v}/cadence-v${v}-android\\.apk"`));
  assert.ok(html.includes(`${release}/download/v${v}/SHA256SUMS.txt`), 'checksums');
  assert.ok(html.includes(`${release}/tag/v${v}`), 'Linux and portable');
  assert.ok(html.includes(`href="${release}"`), 'all releases');
  assert.match(section('downloads'), new RegExp(`Version ${v.replace(/\./g, '\\.')} for Windows, Linux and Android\\.`));
  assert.equal([...html.matchAll(/data-download="windows"/g)].length, 2);
  assert.equal([...html.matchAll(/data-download="android"/g)].length, 2);
});

test('install and backup advice gives its reasons', () => {
  assert.match(text, /not on Google Play yet/);
  assert.match(text, /Don't uninstall first, because uninstalling erases/);
  assert.match(text, /export a complete backup first\. Then you can restore/);
  assert.match(text, /checksum doesn't match the published one, don't install it/);
});

test('retired features and platforms never appear', () => {
  for (const pattern of [/mac ?OS/i, /\bMac\b/i, /\biOS\b/, /iPhone/i, /GitHub backup/i, /Git folder/i, /Git sync/i, /Credential Manager/i, /\bSSH\b/, /HTTPS setup/i, /Changes reset when you reload/i, /Pause animation/i]) {
    assert.doesNotMatch(text, pattern, String(pattern));
  }
  assert.doesNotMatch(html, /—/, 'no em dashes');
});

test('1.10 placeholders stay inside marked release slots', () => {
  const withoutSlots = html
    .replace(/<section[^>]*data-release-slot="1\.10"[\s\S]*?<\/section>/g, '')
    .replace(/<details[^>]*data-release-slot="1\.10"[\s\S]*?<\/details>/g, '')
    .replace(/<p data-release-slot="1\.10">[\s\S]*?<\/p>/g, '')
    .replace(/<a class="nav-link" href="#new">New in 1\.10<\/a>/, '');
  assert.doesNotMatch(withoutSlots.replace(/1\.10\.0/g, ''), /1\.10/);
  assert.match(section('new'), /Artwork and recordings/);
});

test('navigation targets and local resources resolve', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'IDs are unique');
  for (const id of ['main', 'site-nav', 'features', 'product', 'mobile', 'rhyme-lab', 'notes', 'studio', 'new', 'guide', 'help', 'drive-guide', 'downloads']) {
    assert.ok(ids.includes(id), id);
  }
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(id), `target ${id}`);
  for (const [, url] of html.matchAll(/(?:src|href|srcset)="\.\/([^"]+)"/g)) {
    assert.ok(existsSync(fileURLToPath(new URL(url.split('?')[0], root))), `local resource ${url}`);
  }
  assert.match(html, /href="\.\/styles\.css\?v=[\w.-]+"/, 'stylesheet is versioned');
  assert.match(html, /src="\.\/script\.js\?v=[\w.-]+"/, 'script is versioned');
});

test('structure is accessible without the menu script', () => {
  assert.match(html, /<a class="skip-link" href="#main">Skip to content<\/a>/);
  assert.match(html, /<button[^>]*data-menu[^>]*aria-controls="site-nav"[^>]*aria-expanded="false"/);
  assert.equal([...html.matchAll(/<h1\b/g)].length, 1);
  const levels = [...html.matchAll(/<h([1-6])\b/g)].map(m => +m[1]);
  levels.forEach((level, i) => { if (i) assert.ok(level <= levels[i - 1] + 1, 'heading levels do not skip'); });
  for (const [img] of html.matchAll(/<img\b[^>]*>/g)) {
    assert.match(img, /\balt="[^"]+"/, 'image has alt text');
    assert.match(img, /\bwidth="\d+" height="\d+"/, 'image has dimensions');
  }
  assert.equal([...html.matchAll(/<details\b/g)].length, 7);
  assert.match(html, /<details id="drive-guide">/);
  const takes = html.match(/<figure class="takes"[\s\S]*?<\/figure>/)[0];
  assert.doesNotMatch(takes, /<button|<a\b/, 'the takes panel is an illustration, not a fake player');
});

test('help covers 1.10 files, sizes, storage and the vault upgrade (C110-77)', () => {
  const help = section('help');
  for (const text of ['64-bit ARM', 'JPEG, PNG or WebP up to 25 MB', 'MP3, M4A, WAV, FLAC or OGG up to 200 MB', 'Export vault', 'Markdown export leaves the files out', 'Upgrade vault', 'Not in use', 'saves a full backup on that device', 'even if you upgraded your vault in 1.9.6', 'keeps its edits']) {
    assert.ok(help.includes(text), text);
  }
});

test('help carries what changed in 1.9.5 and 1.9.6', () => {
  const help = section('help');
  assert.match(help, /Cadence holds that song and keeps syncing the rest of your writing/);
  assert.match(help, /Cadence can update itself on Android/);
});

test('footer holds only the Ko-fi button and its line', () => {
  const footer = html.match(/<footer class="site-footer">([\s\S]*?)<\/footer>/)?.[1];
  assert.ok(footer);
  const links = [...footer.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(links, ['https://ko-fi.com/insiderdev']);
  assert.match(footer, /Cadence is free, and nothing is ever paywalled\./);
  assert.doesNotMatch(footer.replace(/<[^>]+>/g, ' '), /©|copyright|INSIDER|release notes|Help/i);
});

test('social metadata points to the generated 1200 by 630 image', () => {
  assert.match(html, /property="og:image" content="https:\/\/insider-trading\.github\.io\/cadence-site\/assets\/cadence-site-social\.png"/);
  const png = readFileSync(new URL('assets/cadence-site-social.png', root));
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
});

test('text colors meet contrast on their backgrounds', () => {
  const vars = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map(m => [m[1], m[2]]));
  const lum = hex => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(c => (c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4));
    return .2126 * r + .7152 * g + .0722 * b;
  };
  const ratio = (a, b) => { const [x, y] = [lum(vars[a]), lum(vars[b])].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const pairs = [
    ['ink', 'cream'], ['text-2', 'cream'], ['muted', 'cream'], ['text-2', 'raised'], ['cream', 'ink'],
    ['night-text', 'night'], ['night-muted', 'night'], ['night-muted', 'night-raised'],
    ['on-cyan', 'cyan'], ['on-orange', 'orange'], ['on-pink', 'pink'], ['on-lime', 'lime'], ['on-violet', 'violet'],
    ['ink', 'cyan'], ['ink', 'orange'], ['ink', 'pink'], ['ink', 'violet'], ['ink', 'lime'],
  ];
  for (const [fg, bg] of pairs) assert.ok(ratio(fg, bg) >= 4.5, `${fg} on ${bg}: ${ratio(fg, bg).toFixed(2)}`);
});

test('Home and the Shelf follow the 1.10 section, with their own captures', () => {
  const at = html.indexOf('id="home-shelf"');
  assert.ok(at > html.indexOf('id="new"') && at < html.indexOf('id="guide"'));
  const section = html.slice(at, html.indexOf('</section>', at));
  assert.match(section, /data-release-slot="1\.10"/);
  for (const name of ['home-desktop', 'shelf-desktop', 'shelf-phone']) assert.ok(section.includes(`./assets/cadence-1-10-${name}.jpg`), name);
  assert.match(html, /Allo is the newest lyric font\./);
});

test('the 1.10 video sits after the hero and never plays by itself', () => {
  const at = html.indexOf('id="film"');
  assert.ok(at > html.indexOf('id="hero-title"') && at < html.indexOf('id="features"'));
  const film = section('film');
  assert.match(film, /data-release-slot="1\.10"/);
  const video = film.match(/<video\b[^>]*>/)[0];
  assert.match(video, /\bcontrols\b/, 'works without the script');
  assert.match(video, /preload="none"/);
  assert.doesNotMatch(video, /autoplay|loop/);
  for (const [, path] of video.matchAll(/(?:src|poster)="\.\/([^"]+)"/g)) assert.ok(existsSync(new URL(path, root)), path);
  const file = readFileSync(new URL('assets/cadence-1-10-rewind.mp4', root));
  assert.ok(file.length < 8 * 1024 * 1024, 'under 8 MB');
  assert.ok(file.indexOf('moov') < file.indexOf('mdat'), 'starts before the whole file has loaded');
});
