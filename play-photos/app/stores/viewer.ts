import { defineStore } from 'pinia'
import { ref, shallowRef, markRaw } from 'vue'

export const useViewerStore = defineStore('viewer', () => {
  // Values come from runtimeConfig.public and can be overridden via env
  // (NUXT_PUBLIC_CLOUD_URL, NUXT_PUBLIC_IMAGES360_URL, ...).
  const config = useRuntimeConfig()

  const cloudUrl = ref(config.public.cloudUrl as string)
  const pointBudget = ref(config.public.pointBudget as number)
  const fov = ref(config.public.fov as number)
  // True once the point cloud has finished loading and the scene is ready.
  const isReady = ref(false)
  // True while a heavy 360 panorama texture is being fetched.
  const isPhotoLoading = ref(false)
  // Local Potree Images360 coordinates file (served from public/data/coordinates).
  const coordinatesUrl = ref(config.public.coordinatesUrl as string)
  // Base URL of the 360 images folder (bucket path, Cyrillic folder is percent-encoded).
  const images360Url = ref(config.public.images360Url as string)
  // How many 360 images to bind (evenly sampled along the trajectory). Use 0 for all.
  const images360Limit = ref(config.public.images360Limit as number)
  // Scale of the per-photo filename labels drawn in the scene.
  const images360LabelScale = ref(config.public.images360LabelScale as number)
  // Extension appended to photo filenames that have none.
  const images360Extension = ref(config.public.images360Extension as string)
  // Normalize roll into [-180, 180).
  const images360NormalizeRoll = ref(config.public.images360NormalizeRoll as boolean)
  // Debug orientation offsets (degrees) applied to each panorama's Euler angles.
  const images360RollOffset = ref(config.public.images360RollOffset as number)
  const images360PitchOffset = ref(config.public.images360PitchOffset as number)
  const images360CourseOffset = ref(config.public.images360CourseOffset as number)
  const viewer = shallowRef<any>(null)

  function setPointCloudViewer(v: any) {
    viewer.value = v ? markRaw(v) : null
    isReady.value = !!v
  }

  return {
    viewer,
    cloudUrl,
    pointBudget,
    fov,
    isReady,
    isPhotoLoading,
    setPointCloudViewer,
    coordinatesUrl,
    images360Url,
    images360Limit,
    images360LabelScale,
    images360Extension,
    images360NormalizeRoll,
    images360RollOffset,
    images360PitchOffset,
    images360CourseOffset,
  }
})
