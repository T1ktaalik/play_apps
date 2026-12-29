import tailwindcss from '@tailwindcss/vite'

// Base URL the app is served from (set NUXT_APP_BASE_URL for sub-path hosting,
// e.g. "/viewer/" behind CloudFront). Defaults to the domain root.
const baseURL = process.env.NUXT_APP_BASE_URL || '/'

// Potree and its dependencies are classic (non-module) browser libraries that
// expose globals (window.Potree, window.$, window.jQuery). They must be loaded
// in this exact order, before the Nuxt app boots, so they are injected as
// blocking <script> tags in <head>.
const classicScripts = [
  'libs/jquery/jquery-3.1.1.min.js',
  'libs/spectrum/spectrum.js',
  'libs/jquery-ui/jquery-ui.min.js',
  'libs/other/BinaryHeap.js',
  'libs/tween/tween.min.js',
  'libs/d3/d3.js',
  'libs/proj4/proj4.js',
  'libs/openlayers3/ol.js',
  'libs/i18next/i18next.js',
  'libs/jstree/jstree.js',
  'libs/three.js/build/three.min.js',
  'build_potree/build/potree/potree.js',
  'libs/plasio/js/laslaz.js',
]

// Styles required by the Potree GUI (jQuery UI widgets + spectrum color picker
// + Potree itself). Tailwind is imported separately via app/assets/css/main.css.
const classicStyles = [
  'libs/jquery-ui/jquery-ui.min.css',
  'libs/spectrum/spectrum.css',
  'build_potree/build/potree/potree.css',
]

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  // Fully client-side SPA: Potree relies on window/jQuery/Web Workers and
  // cannot be server-rendered. A static SPA is also ideal for S3 hosting.
  ssr: false,

  app: {
    baseURL,
    head: {
      title: 'Potree Viewer',
      link: classicStyles.map((href) => ({ rel: 'stylesheet', href: baseURL + href })),
      script: classicScripts.map((src) => ({ src: baseURL + src })),
    },
  },

  css: ['~/assets/css/main.css'],

  modules: ['@pinia/nuxt'],

  vite: {
    plugins: [tailwindcss()],
  },

  // Resource locations are exposed to the client and can be overridden without
  // rebuilding, e.g. NUXT_PUBLIC_CLOUD_URL / NUXT_PUBLIC_IMAGES360_URL.
  runtimeConfig: {
    public: {
      cloudUrl:
        'https://storage.yandexcloud.net/pointclouds.nova-engineering.pro/CLOUDS/paramonov-photogrammetry/18122026-cleaned_converted/cloud.js',
      coordinatesUrl: `${baseURL}data/coordinates/param-coor-27122026ed2.txt`,
      images360Url:
        'https://storage.yandexcloud.net/pointclouds.nova-engineering.pro/CLOUDS/paramonov-photogrammetry/360Images-500/%D1%84%D0%BE%D1%82%D0%BE_500',
      images360Limit: 20,
      // Scale of the per-photo filename labels drawn in the scene.
      images360LabelScale: 1,
      // Extension appended to photo filenames that have none in the coordinates.
      images360Extension: '.jpg',
      // Normalize roll into [-180, 180): ((roll + 180) mod 360) - 180.
      images360NormalizeRoll: true,
      // Orientation offsets (degrees) applied to each panorama's Euler angles
      // after Potree's built-in orientation (rotation.set(roll+90, -pitch,
      // -course+90, "ZYX")).
      //
      // The exported image "pitch" is ~88-90 deg while the (correctly leveled)
      // point cloud is ~0 deg, so Potree's -pitch term tilts the sphere almost
      // 90 deg. Adding +90 to the pitch rotation levels it (90 - 88 = +2 deg).
      // Tune all three via env, e.g. NUXT_PUBLIC_IMAGES360_PITCH_OFFSET=90.
      images360RollOffset: -90,
      images360PitchOffset: 90,
      images360CourseOffset: 180,
      pointBudget: 1000000,
      fov: 60,
    },
  },
})
