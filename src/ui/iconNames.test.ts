import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import workboxSw from '../app/watchForUpdates.ts?raw';
import viteConfig from '../../vite.config.ts?raw';
import { Icon } from './Icon';
import { ICON_NAMES } from './iconNames';

it('index.html downloads exactly the icons the app uses', () => {
    const [, list = ''] = /icon_names=([^&"]*)/.exec(indexHtml) ?? [];
    // Google Fonts rejects the request when the names are not sorted.
    expect(list.split(',')).toEqual([...ICON_NAMES].sort());
});

it('Icon sets explicit inline font-size when size is passed so unlayered Google Fonts CSS cannot overflow', () => {
    expect(renderToStaticMarkup(createElement(Icon, { name: 'check', size: 12 })))
        .toContain('style="font-size:12px"');
    expect(renderToStaticMarkup(createElement(Icon, { name: 'check' })))
        .not.toContain('style=');
});

it('PWA configuration keeps update toasts deduplicated and excludes static files from NavigationRoute', () => {
    expect(workboxSw).toContain("id: 'pwa-update'");
    expect(viteConfig).toContain('navigateFallbackDenylist');
});
