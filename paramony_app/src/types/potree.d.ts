// Ambient declarations for Potree and its dependencies.
// These libraries are loaded as classic <script> tags in index.html and are
// exposed as globals (window.Potree, window.$, window.jQuery). No imports are
// required in components - the identifiers below simply tell TypeScript they exist.

declare const Potree: any
declare const $: any
declare const jQuery: any

interface Window {
  viewer: any
}
