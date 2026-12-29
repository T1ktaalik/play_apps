<template>
  <div id="thePointCloudViewerContainer" class="h-full w-full bg-red-100"></div>
  <div class="potree_container" style="position: absolute; width: 100%; height: 100%; left: 0px; top: 0px;">
    <div id="potree_render_area"></div>
    <div id="potree_sidebar_container"></div>
  </div>

  <!-- Loading overlay: shown while the point cloud loads and while a heavy
       360 panorama texture is being downloaded. -->
  <div
    v-if="showLoading"
    class="fixed inset-0 z-[10002] flex items-center justify-center bg-black/60"
  >
    <div class="flex flex-col items-center gap-4">
      <div class="h-12 w-12 animate-spin rounded-full border-4 border-white/30 border-t-white"></div>
      <span class="text-sm font-medium text-white">{{ loadingLabel }}</span>
    </div>
  </div>

  <!-- Debug HUD: focused panorama angles + current camera view. -->
  <div class="pointer-events-none fixed left-2 top-2 z-[10003] space-y-1 font-mono text-xs text-green-400">
    <div v-if="hud" class="rounded bg-black/60 px-2 py-1">{{ hud }}</div>
    <div v-if="viewInfo" class="rounded bg-black/60 px-2 py-1">{{ viewInfo }}</div>
    <div class="rounded bg-black/60 px-2 py-1 text-[10px] text-yellow-300">
      axes X=red Y=green Z=blue — photo (on sphere) / world (at photo) / camera (view)
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, nextTick, watch, computed, ref } from 'vue'
import { useViewerStore } from '~/stores/viewer'

const store = useViewerStore()

// Debug HUD text (angles of the focused panorama + current camera view).
const hud = ref('')
const viewInfo = ref('')

const showLoading = computed(() => !store.isReady || store.isPhotoLoading)
const loadingLabel = computed(() =>
  store.isPhotoLoading ? 'Loading panorama…' : 'Loading scene…',
)

let viewer: any = null
// Debug axes helpers.
let camAxes: any = null
let worldAxes: any = null

onMounted(async () => {
  // Wait until the template DOM (potree_render_area / potree_sidebar_container) is rendered.
  await nextTick()

  const renderArea = document.getElementById('potree_render_area')
  if (!renderArea) {
    console.error('[Potree] #potree_render_area not found')
    return
  }

  viewer = new Potree.Viewer(renderArea)

  viewer.setEDLEnabled(true)
  viewer.setFOV(store.fov)
  viewer.setPointBudget(store.pointBudget)
  viewer.loadSettingsFromURL()
  viewer.setDescription('')

  viewer.loadGUI(() => {
    viewer.setLanguage('en')
    $('#menu_appearance').next().show()
  })

  // Expose the viewer globally and to the Pinia store.
  ;(window as any).viewer = viewer
  store.setPointCloudViewer(viewer)

  // Debug axes: camera frame (follows the view) + world frame at the photo.
  const THREE = (window as any).THREE
  if (THREE) {
    camAxes = new THREE.AxesHelper(50)
    viewer.scene.scene.add(camAxes)
    worldAxes = new THREE.AxesHelper(100)
    viewer.scene.scene.add(worldAxes)
    worldAxes.visible = false
  }

  // Debug HUD: report the current camera position / look direction on every
  // (throttled) viewer update, so it can be compared with the point cloud.
  const camera = viewer.scene.getActiveCamera()
  const dirVec = camera.position.clone()
  let lastUpdate = 0
  viewer.addEventListener('update', () => {
    const now = performance.now()
    if (now - lastUpdate < 100) return
    lastUpdate = now
    camera.getWorldDirection(dirVec)
    if (camAxes) {
      camAxes.position.copy(camera.position)
      camAxes.quaternion.copy(camera.quaternion)
    }
    const p = camera.position
    const heading = (Math.atan2(dirVec.y, dirVec.x) * 180) / Math.PI
    const pitch = (Math.asin(Math.max(-1, Math.min(1, dirVec.z))) * 180) / Math.PI
    const f = (v: number) => v.toFixed(2)
    viewInfo.value =
      `pos=(${f(p.x)}, ${f(p.y)}, ${f(p.z)})  ` +
      `dir=(${f(dirVec.x)}, ${f(dirVec.y)}, ${f(dirVec.z)})  ` +
      `heading=${heading.toFixed(1)}  pitch=${pitch.toFixed(1)}`
  })

  Potree.loadPointCloud(store.cloudUrl, 'cloud', (e: any) => {
    viewer.scene.addPointCloud(e.pointcloud)

    const material = e.pointcloud.material
    material.size = 1
    material.pointSizeType = Potree.PointSizeType.ADAPTIVE

    viewer.fitToScreen()
    store.isReady = true

    // Bind the 360 panoramas to the point cloud.
    loadImages360()
  })
})

// Loads 360 images and binds them to the scene.
// The coordinates file lives locally, while the images live on the bucket, so we
// build the Images360 structure ourselves instead of using Images360Loader.load
// (which expects a single folder containing both "coordinates.txt" and the images).
async function loadImages360() {
  if (!viewer) return

  try {
    const response = await fetch(store.coordinatesUrl)
    const text = await response.text()

    // Skip the header line, exactly like Images360Loader.load does.
    const lines = text.split(/\r?\n/).slice(1)

    const images360 = new Potree.Images360(viewer)

    // Photo axes: drawn in the sphere's local frame so they show the photo orientation.
    if ((window as any).THREE) {
      const photoAxes = new (window as any).THREE.AxesHelper(1)
      images360.sphere.add(photoAxes)
    }

    // Wrap Images360.load so a loading overlay is shown while the (heavy) 360
    // panorama texture is downloaded. Potree's own load() resolves only on
    // success, so a failed or hung request would leave the overlay stuck; here
    // we resolve on error as well and add a safety timeout.
    const loadImage360 = images360.load.bind(images360)
    images360.load = (image: any) => {
      store.isPhotoLoading = true
      const THREE = (window as any).THREE
      const done = () => { store.isPhotoLoading = false }
      if (!THREE) {
        return loadImage360(image).finally(done)
      }
      return new Promise<void>((resolve) => {
        let settled = false
        const finish = () => { if (!settled) { settled = true; resolve() } }
        const timeout = setTimeout(() => {
          console.warn('[Potree] image load timed out', image.file)
          finish()
        }, 20000)
        const texture = new THREE.TextureLoader().load(
          image.file,
          () => { clearTimeout(timeout); finish() },
          undefined,
          (err: any) => {
            console.error('[Potree] image load failed', image.file, err)
            clearTimeout(timeout)
            finish()
          },
        )
        texture.wrapS = THREE.RepeatWrapping
        texture.repeat.x = -1
        image.texture = texture
      }).finally(done)
    }

    // Correct the panorama orientation and report the current image angles.
    // Potree's built-in orientation sets sphere.rotation.set(roll+90, -pitch,
    // -course+90, "ZYX"); we apply configurable per-axis offsets on top so the
    // orientation can be tuned without touching Potree's source.
    const d2r = (deg: number) => (deg * Math.PI) / 180
    const rollOff = d2r(store.images360RollOffset ?? 0)
    const pitchOff = d2r(store.images360PitchOffset ?? 0)
    const courseOff = d2r(store.images360CourseOffset ?? 0)
    const focusImage360 = images360.focus.bind(images360)
    images360.focus = (image: any) => {
      const result = focusImage360(image)
      images360.sphere.rotation.x += rollOff
      images360.sphere.rotation.y += pitchOff
      images360.sphere.rotation.z += courseOff
      if (worldAxes) {
        worldAxes.position.set(image.position[0], image.position[1], image.position[2])
        worldAxes.visible = true
      }
      const fmt = (v: any) => (typeof v === 'number' ? v.toFixed(3) : String(v))
      hud.value = `course=${fmt(image.course)}  pitch=${fmt(image.pitch)}  roll=${fmt(image.roll)}`
      return result
    }

    const parsed: any[] = []

    for (const line of lines) {
      if (line.trim().length === 0) continue

      const tokens = line.split(/\t/)
      const [rawFilename, time, long, lat, alt, course, pitch, roll] = tokens
      if (!rawFilename) continue

      const rawName = rawFilename.replace(/"/g, '').trim()
      // Append the configured extension when the coordinates list bare names.
      const filename = /\.[a-z0-9]+$/i.test(rawName)
        ? rawName
        : `${rawName}${store.images360Extension ?? '.jpg'}`
      const file = `${store.images360Url}/${filename}`

      const lon = parseFloat(long ?? '')
      const latN = parseFloat(lat ?? '')
      const altitude = parseFloat(alt ?? '')
      // Scene position: taken directly from the coordinates file (no transformation).
      const position = [lon, latN, altitude]

      // Normalize roll into [-180, 180) when enabled.
      let rollVal = parseFloat(roll ?? '')
      if (store.images360NormalizeRoll) {
        rollVal = ((((rollVal + 180) % 360) + 360) % 360) - 180
      }

      parsed.push({
        file,
        time: parseFloat(time ?? ''),
        longitude: lon,
        latitude: latN,
        altitude,
        course: parseFloat(course ?? ''),
        pitch: parseFloat(pitch ?? ''),
        roll: rollVal,
        position,
        mesh: null,
      })
    }

    // Optionally bind only a subset, sampled evenly along the trajectory.
    const limit = store.images360Limit
    const selected = (limit && limit > 0 && limit < parsed.length)
      ? sampleEvenly(parsed, limit)
      : parsed

    images360.images.push(...selected)

    // Filename labels at each photo position.
    if ((window as any).THREE) {
      const labelScale = store.images360LabelScale ?? 1
      for (const img of selected) {
        const name = String(img.file).split('/').pop() ?? ''
        const label = new Potree.TextSprite(name)
        label.setTextColor({ r: 255, g: 255, b: 0, a: 1 })
        label.setBorderColor({ r: 0, g: 0, b: 0, a: 1 })
        label.position.set(img.position[0], img.position[1], img.position[2])
        label.scale.set(labelScale, labelScale, labelScale)
        images360.node.add(label)
      }
    }

    Potree.Images360Loader.createSceneNodes(images360, { forward: (a: number[]) => a })

    // The openlayers map view can only sync 360 images when the point cloud has a
    // geographic/scene projection (MapView.toMap is built in setSceneProjection).
    // Local clouds have no projection, so temporarily detach the map listener to
    // avoid "Cannot read properties of undefined (reading 'forward')" errors.
    const scene = viewer.scene
    const mapView = viewer.mapView
    const mapCanSync = !!(mapView && mapView.toMap)
    if (!mapCanSync && mapView?.on360ImagesAdded) {
      scene.removeEventListener('360_images_added', mapView.on360ImagesAdded)
    }

    scene.add360Images(images360)

    if (!mapCanSync && mapView?.on360ImagesAdded) {
      scene.addEventListener('360_images_added', mapView.on360ImagesAdded)
    }

    console.log(`[Potree] bound ${images360.images.length} 360 images`)
  } catch (err) {
    console.error('[Potree] failed to load 360 images', err)
  }
}

// Returns up to `count` items spread evenly across the array (keeps first and last).
function sampleEvenly<T>(items: T[], count: number): T[] {
  if (count <= 0 || items.length <= count) return items

  const result: T[] = []
  const step = (items.length - 1) / (count - 1)
  for (let i = 0; i < count; i++) {
    result.push(items[Math.round(i * step)]!)
  }
  return result
}

watch(() => store.pointBudget, (value) => {
  viewer?.setPointBudget(value)
})

watch(() => store.fov, (value) => {
  viewer?.setFOV(value)
})

onBeforeUnmount(() => {
  try {
    viewer?.renderer?.dispose?.()
  } catch (err) {
    console.warn('[Potree] dispose failed', err)
  }

  viewer = null
  ;(window as any).viewer = null
  store.setPointCloudViewer(null)
})
</script>
