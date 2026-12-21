import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import vercelJson from '../../vercel.json?raw';
import viteConfig from '../../vite.config.ts?raw';
import workboxSw from '../app/watchForUpdates.ts?raw';
import fontDataUrl from '../assets/material-symbols-rounded.woff2?inline';
import fontManifestRaw from '../assets/material-symbols-rounded.json?raw';
import { Icon } from './Icon';
import { ICON_NAMES } from './iconNames';

const decodeDataUrl = (dataUrl: string): Uint8Array => {
    const base64 = dataUrl.split(',')[1] ?? '';
    const binary = atob(base64);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};

const sha256Hex = async (bytes: Uint8Array): Promise<string> => {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

it('self-hosted WOFF2 subset matches ICON_NAMES and has valid magic bytes and checksum', async () => {
    expect(fontDataUrl.startsWith('data:')).toBe(true);
    const fontBytes = decodeDataUrl(fontDataUrl);
    const magic = String.fromCharCode(...fontBytes.subarray(0, 4));
    const manifest = JSON.parse(fontManifestRaw) as { icons: string[]; sha256: string; bytes: number };

    expect(magic).toBe('wOF2');
    expect(fontBytes.byteLength).toBeGreaterThan(1000);
    expect(fontBytes.byteLength).toBeLessThan(50_000);
    expect(manifest.bytes).toBe(fontBytes.byteLength);
    expect(await sha256Hex(fontBytes)).toBe(manifest.sha256);
    expect(manifest.icons).toEqual([...ICON_NAMES].sort());
});

it('removes external Google Fonts dependencies from index.html, PWA config, and CSP', () => {
    expect(indexHtml).not.toContain('fonts.googleapis.com');
    expect(indexHtml).not.toContain('fonts.gstatic.com');
    expect(viteConfig).not.toContain('fonts.googleapis.com');
    expect(viteConfig).not.toContain('fonts.gstatic.com');
    expect(viteConfig).toContain('woff2');
    expect(vercelJson).not.toContain('fonts.googleapis.com');
    expect(vercelJson).not.toContain('fonts.gstatic.com');
    expect(vercelJson).toContain("font-src 'self'");
});

it('Icon sets explicit inline font-size when size is passed so it overrides base class size', () => {
    expect(renderToStaticMarkup(createElement(Icon, { name: 'check', size: 12 })))
        .toContain('style="font-size:12px"');
    expect(renderToStaticMarkup(createElement(Icon, { name: 'check' })))
        .not.toContain('style=');
});

it('PWA configuration keeps update toasts deduplicated and excludes static files from NavigationRoute', () => {
    expect(workboxSw).toContain("id: 'pwa-update'");
    expect(viteConfig).toContain('navigateFallbackDenylist');
});
