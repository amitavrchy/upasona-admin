// Console theme: 'system' follows the OS, or the user picks light/dark. Stored in localStorage and
// applied as <html data-theme="light|dark"> by an inline script before the first paint.

export type ThemePref = 'system' | 'light' | 'dark';
export const THEME_KEY = 'upasona-admin-theme';
export const THEME_PREFS: ThemePref[] = ['system', 'light', 'dark'];

export const parsePref = (v: unknown): ThemePref => (v === 'light' || v === 'dark' ? v : 'system');

export const resolveTheme = (pref: ThemePref, systemDark: boolean): 'light' | 'dark' => (pref === 'system' ? (systemDark ? 'dark' : 'light') : pref);

/** Runs in <head> before paint (keep it dependency-free and ES5). */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem(${JSON.stringify(THEME_KEY)});var d=p==="dark"||(p!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute("data-theme",d?"dark":"light")}catch(e){}})()`;
