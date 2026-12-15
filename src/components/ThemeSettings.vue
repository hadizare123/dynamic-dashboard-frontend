<script setup>
import { ref, watchEffect } from 'vue'

const dark = ref(true)
try { dark.value = localStorage.getItem('display-theme') !== 'light' } catch {}
const legacyColors = { blue: '#3b82f6', green: '#10b981', violet: '#a855f7', amber: '#f59e0b' }
const selectedColor = ref('default')
const paletteOpen = ref(false)
const hue = ref(220), saturation = ref(75), brightness = ref(95)
try {
  const saved = localStorage.getItem('display-color')
  if (legacyColors[saved] || /^#[0-9a-f]{6}$/i.test(saved || '')) selectedColor.value = legacyColors[saved] || saved
} catch {}
function setPaletteColor(hex) {
  const channels = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
  const max = Math.max(...channels), min = Math.min(...channels), delta = max - min
  let angle = 0
  if (delta) {
    if (max === channels[0]) angle = ((channels[1] - channels[2]) / delta) % 6
    else if (max === channels[1]) angle = (channels[2] - channels[0]) / delta + 2
    else angle = (channels[0] - channels[1]) / delta + 4
  }
  hue.value = Math.round((angle * 60 + 360) % 360)
  saturation.value = max ? Math.round(delta / max * 100) : 0
  brightness.value = Math.round(max * 100)
}
if (selectedColor.value !== 'default') setPaletteColor(selectedColor.value)
function applyPaletteColor() {
  const chroma = brightness.value / 100 * saturation.value / 100
  const segment = hue.value / 60
  const intermediate = chroma * (1 - Math.abs(segment % 2 - 1))
  const channels = segment < 1 ? [chroma, intermediate, 0] : segment < 2 ? [intermediate, chroma, 0] : segment < 3 ? [0, chroma, intermediate] : segment < 4 ? [0, intermediate, chroma] : segment < 5 ? [intermediate, 0, chroma] : [chroma, 0, intermediate]
  const offset = brightness.value / 100 - chroma
  selectedColor.value = '#' + channels.map(channel => Math.round((channel + offset) * 255).toString(16).padStart(2, '0')).join('')
}
function updatePalette(event) {
  const bounds = event.currentTarget.getBoundingClientRect()
  saturation.value = Math.round(Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)) * 100)
  brightness.value = Math.round((1 - Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height))) * 100)
  applyPaletteColor()
}
function startPaletteDrag(event) {
  event.currentTarget.setPointerCapture(event.pointerId)
  updatePalette(event)
}
function movePalette(event) {
  if (event.currentTarget.hasPointerCapture(event.pointerId)) updatePalette(event)
}
function paletteKey(event) {
  const changes = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }
  const change = changes[event.key]
  if (!change) return
  event.preventDefault()
  saturation.value = Math.max(0, Math.min(100, saturation.value + change[0]))
  brightness.value = Math.max(0, Math.min(100, brightness.value + change[1]))
  applyPaletteColor()
}
watchEffect(() => {
  const theme = dark.value ? 'dark' : 'light'
  document.documentElement.dataset.theme = theme
  try { localStorage.setItem('display-theme', theme) } catch {}
})
watchEffect(() => {
  if (selectedColor.value === 'default') {
    delete document.documentElement.dataset.color
    document.documentElement.style.removeProperty('--system-color')
  } else {
    document.documentElement.dataset.color = 'custom'
    document.documentElement.style.setProperty('--system-color', selectedColor.value)
  }
  try { localStorage.setItem('display-color', selectedColor.value) } catch {}
})
</script>

<template>
  <section class="theme-settings" aria-label="تنظیمات نمایش">
    <strong>حالت نمایش</strong>
    <label>
      <span :class="{ active: !dark }">معمولی</span>
      <input class="mode-slider" type="range" min="0" max="1" step="1" dir="rtl"
        aria-label="حالت نمایش" :aria-valuetext="dark ? 'تاریک' : 'معمولی'"
        :value="Number(dark)" @input="dark = $event.target.value === '1'">
      <span :class="{ active: dark }">تاریک</span>
    </label>
    <fieldset class="color-settings">
      <legend>رنگ سامانه</legend>
      <div class="color-actions">
        <button type="button" class="palette-toggle" :aria-expanded="paletteOpen" aria-controls="system-color-palette" @click="paletteOpen = !paletteOpen">
          <span class="color-swatch" :style="{ backgroundColor: selectedColor === 'default' ? '#8796b0' : selectedColor }" aria-hidden="true"></span>
          انتخاب رنگ
        </button>
        <button type="button" class="reset-color" :disabled="selectedColor === 'default'" @click="selectedColor = 'default'">پیش‌فرض</button>
      </div>
      <div v-if="paletteOpen" id="system-color-palette" class="palette">
        <div class="color-area" role="slider" tabindex="0" aria-label="غلظت و روشنایی رنگ؛ با کلیدهای جهت‌دار تغییر دهید"
          aria-valuemin="0" aria-valuemax="100" :aria-valuenow="saturation" :aria-valuetext="`غلظت ${saturation} درصد، روشنایی ${brightness} درصد`"
          :style="{ backgroundColor: `hsl(${hue}, 100%, 50%)` }"
          @pointerdown="startPaletteDrag" @pointermove="movePalette" @keydown="paletteKey">
          <span class="palette-marker" :style="{ left: saturation + '%', top: (100 - brightness) + '%' }"></span>
        </div>
        <label class="hue-label">طیف رنگ
          <input v-model.number="hue" class="hue-slider" type="range" min="0" max="359" dir="ltr" aria-label="طیف رنگ" @input="applyPaletteColor">
        </label>
        <span class="color-name" dir="ltr">{{ selectedColor === 'default' ? 'پیش‌فرض' : selectedColor.toUpperCase() }}</span>
      </div>
    </fieldset>
  </section>
</template>

<style scoped>
.theme-settings, label { display:flex; align-items:center; gap:10px; }
.theme-settings { flex-direction:column; align-items:stretch; width:100%; margin-top:8px; padding:12px; border:1px solid #8896bc55; border-radius:16px; background:#ffffff0a; color:#f1f5f9; font-size:13px; }
label { justify-content:space-between; }
span { opacity:.75; }
.active { opacity:1; font-weight:700; }
.mode-slider { appearance:none; width:50px; height:26px; padding:3px; border-radius:20px; background:#6366ce; cursor:pointer; }
.mode-slider::-webkit-slider-thumb { appearance:none; width:20px; height:20px; border-radius:50%; background:white; box-shadow:0 1px 4px #17255455; }
.mode-slider::-moz-range-thumb { width:20px; height:20px; border:none; border-radius:50%; background:white; }
input:focus-visible { outline:2px solid currentColor; outline-offset:3px; }
.color-settings { margin-top:4px; border:0; border-top:1px solid #ffffff20; padding:12px 0 0; }
.color-settings legend { padding-left:6px; font-weight:700; }
.color-actions { display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:8px; }
.palette-toggle { display:flex; align-items:center; gap:8px; color:#f1f5f9; }
.color-swatch { width:26px; height:26px; border:1px solid #ffffff99; border-radius:50%; opacity:1; }
.reset-color { color:#cbd5e1; font-size:11px; }
.reset-color:disabled { opacity:.45; }
.palette { margin-top:12px; }
.color-area { position:relative; height:112px; border:1px solid #ffffff70; border-radius:8px; background-image:linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent); cursor:crosshair; touch-action:none; direction:ltr; }
.color-area:focus-visible { outline:2px solid white; outline-offset:3px; }
.palette-marker { position:absolute; width:14px; height:14px; border:2px solid white; border-radius:50%; box-shadow:0 0 2px 1px #000; transform:translate(-50%, -50%); pointer-events:none; opacity:1; }
.hue-label { display:flex; align-items:stretch; flex-direction:column; gap:5px; margin-top:10px; }
.hue-slider { appearance:none; width:100%; height:12px; border-radius:8px; background:linear-gradient(to right, red, yellow, lime, cyan, blue, magenta, red); cursor:pointer; }
.hue-slider::-webkit-slider-thumb { appearance:none; width:16px; height:16px; border:2px solid white; border-radius:50%; background:transparent; box-shadow:0 0 2px #000; }
.hue-slider::-moz-range-thumb { width:13px; height:13px; border:2px solid white; border-radius:50%; background:transparent; }
.color-name { display:block; margin-top:8px; color:#e2e8f0; opacity:1; text-align:center; }
</style>
