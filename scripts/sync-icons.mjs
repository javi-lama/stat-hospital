import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const iconNamesPath = resolve(root, 'src/ui/iconNames.ts');
const outFontPath = resolve(root, 'src/assets/material-symbols-rounded.woff2');
const outMetaPath = resolve(root, 'src/assets/material-symbols-rounded.json');

const iconNamesSource = readFileSync(iconNamesPath, 'utf8');
const arrayMatch = iconNamesSource.match(/export const ICON_NAMES = \[([\s\S]*?)\] as const/);
if (!arrayMatch) {
    throw new Error('Could not parse ICON_NAMES from src/ui/iconNames.ts');
}

const icons = [...new Set([...arrayMatch[1].matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]))].sort();
if (icons.length === 0) {
    throw new Error('ICON_NAMES parsed as empty');
}

const cssUrl = `https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:wght@500&icon_names=${icons.join(',')}&display=block`;
const cssRes = await fetch(cssUrl, {
    headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    },
});
if (!cssRes.ok) {
    throw new Error(`Failed to fetch font CSS: ${cssRes.status} ${cssRes.statusText}`);
}

const css = await cssRes.text();
const fontMatch = css.match(/src:\s*url\((https:\/\/[^)]+)\)\s*format\('woff2'\)/);
if (!fontMatch) {
    throw new Error('Could not find WOFF2 URL in Google Fonts stylesheet');
}

const fontRes = await fetch(fontMatch[1]);
if (!fontRes.ok) {
    throw new Error(`Failed to fetch WOFF2 font: ${fontRes.status} ${fontRes.statusText}`);
}

const buffer = Buffer.from(await fontRes.arrayBuffer());
if (buffer.subarray(0, 4).toString('ascii') !== 'wOF2') {
    throw new Error('Downloaded asset is not a valid WOFF2 font');
}
if (buffer.length <= 1000 || buffer.length >= 50_000) {
    throw new Error(`Unexpected WOFF2 subset size: ${buffer.length} bytes`);
}

const sha256 = createHash('sha256').update(buffer).digest('hex');

mkdirSync(dirname(outFontPath), { recursive: true });
writeFileSync(outFontPath, buffer);
writeFileSync(outMetaPath, `${JSON.stringify({ icons, sha256, bytes: buffer.length }, null, 2)}\n`);

process.stdout.write(`Synced ${icons.length} Material Symbols glyphs (${buffer.length} bytes, sha256 ${sha256.slice(0, 12)})\n`);
