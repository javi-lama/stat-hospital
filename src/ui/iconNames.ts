/**
 * Every Material Symbol the app uses. The font is downloaded with only these glyphs:
 * keep the icon_names list in index.html equal to this one (a test checks it).
 */
export const ICON_NAMES = [
    'add',
    'arrow_forward',
    'assignment',
    'autorenew',
    'badge',
    'bed',
    'biotech',
    'calendar_month',
    'check',
    'chevron_left',
    'chevron_right',
    'close',
    'cloud_off',
    'data_usage',
    'description',
    'edit',
    'expand_more',
    'filter_list',
    'healing',
    'local_hospital',
    'lock_open',
    'person',
    'radiology',
    'science',
    'settings',
    'stethoscope',
    'swap_horiz',
    'sync',
    'task',
    'tune',
    'verified_user',
    'visibility',
    'visibility_off',
    'warning',
    'water_drop',
] as const;

export type IconName = (typeof ICON_NAMES)[number];
