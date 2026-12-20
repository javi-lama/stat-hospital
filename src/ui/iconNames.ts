/**
 * Every Material Symbol the app uses. The font is downloaded with only these glyphs:
 * keep the icon_names list in index.html equal to this one (a test checks it).
 */
export const ICON_NAMES = [
    'add',
    'assignment',
    'bed',
    'check',
    'checklist',
    'chevron_left',
    'chevron_right',
    'close',
    'cloud_off',
    'content_copy',
    'delete',
    'description',
    'edit',
    'expand_more',
    'healing',
    'logout',
    'more_horiz',
    'radiology',
    'redo',
    'remove',
    'science',
    'stethoscope',
    'swap_horiz',
    'sync',
    'tune',
    'visibility',
    'visibility_off',
    'warning',
    'water_drop',
] as const;

export type IconName = (typeof ICON_NAMES)[number];
