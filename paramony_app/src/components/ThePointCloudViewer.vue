<template>
	<div id="thePointCloudViewerContainer" class="bg-red-100 h-full w-full"></div>
	<div class="potree_container" style="position: absolute; width: 100%; height: 100%; left: 0px; top: 0px;">
		<div id="potree_render_area"></div>
		<div id="potree_sidebar_container"></div>
	</div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
import { useViewerStore } from '../stores/viewer'

const store = useViewerStore()

let viewer: any = null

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
		//viewer.toggleSidebar();
	})

	// Expose the viewer globally and to the Pinia store.
	window.viewer = viewer
	store.setPointCloudViewer(viewer)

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
// The cloud uses local coordinates, therefore the projection transform is identity.
async function loadImages360() {
	if (!viewer) return

	try {
		const response = await fetch(store.coordinatesUrl)
		const text = await response.text()

		// Skip the header line, exactly like Images360Loader.load does.
		const lines = text.split(/\r?\n/).slice(1)

		const images360 = new Potree.Images360(viewer)
		const transform = { forward: (a: number[]) => a } // local coordinates: no reprojection

		const parsed: any[] = []

		for (const line of lines) {
			if (line.trim().length === 0) continue

			const tokens = line.split(/\t/)
			const [rawFilename, time, long, lat, alt, course, pitch, roll] = tokens
			if (!rawFilename) continue

			const filename = rawFilename.replace(/"/g, '').trim()
			const file = `${store.images360Url}/${filename}`

			const lon = parseFloat(long)
			const latN = parseFloat(lat)
			const altitude = parseFloat(alt)
			// Scene position (local coordinates: identity transform).
			const position = [...transform.forward([lon, latN]), altitude]

			parsed.push({
				file,
				time: parseFloat(time),
				longitude: lon,
				latitude: latN,
				altitude,
				course: parseFloat(course),
				pitch: parseFloat(pitch),
				roll: parseFloat(roll),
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

		Potree.Images360Loader.createSceneNodes(images360, transform)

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

		// --- DEBUG ---
		;(window as any).__viewer = viewer
		;(window as any).__images360 = images360
		const first = images360.images[0]
		console.log('[DEBUG] first', JSON.stringify({ course: first.course, pitch: first.pitch, roll: first.roll, position: first.position }))
		setTimeout(() => {
			try {
				const pcs = viewer.scene.pointclouds ?? []
				pcs.forEach((pc: any) => { pc.visible = false })
				first.file = '/data/frames_001.jpg' // local copy to bypass bucket CORS
				images360.focus(first)
				images360.sphere.visible = true
				images360.sphere.scale.set(100, 100, 100)
				console.log('[DEBUG] cloud hidden, sphere shown; cam', viewer.scene.getActiveCamera().position.toArray())
				setTimeout(() => {
					console.log('[DEBUG] sphere map set?', !!images360.sphere.material.map, 'texture?', !!first.texture, 'file', first.file)
				}, 4000)
			} catch (e) { console.error('[DEBUG] focus err', e) }
		}, 1500)
		// --- /DEBUG ---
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
		result.push(items[Math.round(i * step)])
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
	window.viewer = null
	store.setPointCloudViewer(null)
})
</script>
