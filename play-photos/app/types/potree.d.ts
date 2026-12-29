// Ambient declarations for Potree and its dependencies.
// These libraries are loaded as classic <script> tags from nuxt.config.ts
// (app.head) and are exposed as globals (window.Potree, window.$, window.jQuery).
// No imports are required in components - the identifiers below simply tell
// TypeScript that they exist.

declare const Potree: any
declare const $: any
declare const jQuery: any

interface Window {
  viewer: any
}
