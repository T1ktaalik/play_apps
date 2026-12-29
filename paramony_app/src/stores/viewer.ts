import { defineStore } from 'pinia'
import { ref, shallowRef, markRaw } from 'vue'

export const useViewerStore = defineStore( 'viewer', () => {
  
    
    const cloudUrl = ref('https://storage.yandexcloud.net/pointclouds.nova-engineering.pro/CLOUDS/paramonov-photogrammetry/18122026-cleaned_converted/cloud.js')
    const pointBudget = ref(1000000)
    const fov = ref(60)
    const isReady= ref(false)
    // Local Potree Images360 coordinates file (served from public/data/coordinates).
    const coordinatesUrl = ref('/data/coordinates/paramony-coordinates-500.txt')
    // Base URL of the 360 images folder (bucket path, Cyrillic folder is percent-encoded).
    const images360Url = ref('https://storage.yandexcloud.net/pointclouds.nova-engineering.pro/CLOUDS/paramonov-photogrammetry/360Images-500/%D1%84%D0%BE%D1%82%D0%BE_500')
    // How many 360 images to bind (evenly sampled along the trajectory). Use 0 for all.
    const images360Limit = ref(20)
    const viewer = shallowRef<any>(null)
    function setPointCloudViewer(v: any) {
     viewer.value = v ? markRaw(v) : null
      isReady.value = !!v
    }

  return {
    viewer, cloudUrl, pointBudget, fov, isReady, setPointCloudViewer, coordinatesUrl, images360Url, images360Limit
  }
})