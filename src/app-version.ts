/** Set by vite.config.ts when the app is built. Scripts that share the app's code have none. */
declare const __APP_VERSION__: string | undefined;

/** The version, and the commit for a build of the site, such as "0.1.0+4d27d7b". */
export const appVersion = typeof __APP_VERSION__ === 'undefined' ? 'unknown' : __APP_VERSION__;
