/**
 * The "include internal accounts" control (demo and staff accounts) is a local-development aid only.
 * Staging and production are both `vite build`, where DEV is false, so it never shows there.
 * Read at call time so tests can flip it with vi.stubEnv('DEV', ...).
 */
export const canIncludeInternal = (): boolean => import.meta.env.DEV === true
