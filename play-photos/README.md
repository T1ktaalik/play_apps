# play-photos

A [Potree](https://potree.org/) point-cloud viewer wrapped in a [Nuxt](https://nuxt.com/)
application. Fully frontend-driven (no backend), built as a client-side SPA and
intended to be deployed as static files to Amazon S3.

## Architecture

- **SPA (`ssr: false`)** - Potree and its dependencies (jQuery, jQuery UI, three.js,
  Web Workers, sql.js) rely on browser globals and cannot be server-rendered.
- **Static assets** live in [`public/`](public) and are served as-is:
  - `public/build_potree/build/potree/` - Potree library, workers and resources
  - `public/libs/` - third-party libraries (jQuery, d3, proj4, OpenLayers, ...)
  - `public/data/` - 360 image coordinates and local sample frames
- **Classic scripts** are injected via `app.head` in [`nuxt.config.ts`](nuxt.config.ts:1)
  in the exact order Potree expects, before the Nuxt app boots.
- **Viewer component** [`app/components/PotreeViewer.client.vue`](app/components/PotreeViewer.client.vue:1)
  is client-only and initializes `Potree.Viewer` in `onMounted`.
- **State** is held in a Pinia store [`app/stores/viewer.ts`](app/stores/viewer.ts:1).
- **Resource URLs** are configurable at runtime via `runtimeConfig.public`.

## Requirements

- Node.js `^22.22.3 || ^24.15.0 || >=26.0.0` (required by Nuxt 4.7).
- The Potree library and its `libs/` are checked into `public/` - no extra install.

## Setup

```bash
npm install
```

Optionally create a `.env` from [`.env.example`](.env.example) to point at a
different bucket or hosting sub-path.

## Development

```bash
npm run dev
```

Serves the app on http://localhost:3000.

## Build (static SPA for S3)

```bash
npm run generate
```

The static output is written to `.output/public/`. Preview it locally with:

```bash
npm run preview
```

## Deploy to S3

Prerequisites: [AWS CLI](https://aws.amazon.com/cli/) configured with credentials
that can write to your bucket.

1. Set your bucket name in the `deploy:s3` script of [`package.json`](package.json:5)
   (defaults to `s3://play-photos`), then run:

   ```bash
   npm run deploy:s3
   ```

   Or sync manually:

   ```bash
   npm run generate
   aws s3 sync .output/public s3://YOUR_BUCKET --delete
   ```

2. Configure the bucket for static website / CloudFront hosting:
   - **Index document:** `index.html`
   - **Error document:** `index.html` (SPA fallback so deep links resolve to the app)
   - If served from a **sub-path**, set `NUXT_APP_BASE_URL` (e.g. `/viewer/`) before
     `npm run generate`.

3. Caching suggestion: long-lived cache for hashed assets under `/_nuxt/`, and a
   short cache (or no-cache) for `index.html`.

## Configuration

All public settings are defined in [`nuxt.config.ts`](nuxt.config.ts:1) under
`runtimeConfig.public` and can be overridden with environment variables:

| Variable | Description |
| --- | --- |
| `NUXT_APP_BASE_URL` | Base path the app is served from (default `/`) |
| `NUXT_PUBLIC_CLOUD_URL` | URL of the Potree `cloud.js` |
| `NUXT_PUBLIC_IMAGES360_URL` | Base URL of the 360 images folder |
| `NUXT_PUBLIC_IMAGES360_LIMIT` | Number of 360 images to bind (0 = all) |
| `NUXT_PUBLIC_POINT_BUDGET` | Point budget |
| `NUXT_PUBLIC_FOV` | Camera field of view |
