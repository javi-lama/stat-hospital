import { expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import { ICON_NAMES } from './iconNames';

it('index.html downloads exactly the icons the app uses', () => {
    const [, list = ''] = /icon_names=([^&"]*)/.exec(indexHtml) ?? [];
    // Google Fonts rejects the request when the names are not sorted.
    expect(list.split(',')).toEqual([...ICON_NAMES].sort());
});
