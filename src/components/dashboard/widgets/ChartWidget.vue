<template>
  <div class="chart-card" dir="rtl">
    <div class="chart-content">
      <header class="chart-header">
        <h3>{{ title }}</h3>
        <span class="chart-type">{{ chartTypeLabel }}</span>
      </header>

      <!-- Chart.js measures this dedicated parent, not the whole card. -->
      <div class="chart-pane">
        <canvas ref="chartCanvas" role="img" :aria-label="`${chartTypeLabel}: ${title}`"></canvas>
      </div>

      <button
        v-if="!isDoughnut && entries.length"
        type="button"
        class="chart-data-toggle"
        :aria-expanded="showDetails"
        @click="showDetails = !showDetails"
      >{{ showDetails ? 'بستن جزئیات' : 'مشاهدهٔ همهٔ داده‌ها' }}</button>

      <div
        v-if="entries.length && (isDoughnut || showDetails)"
        class="chart-details"
        role="region"
        :aria-label="isDoughnut ? 'نام و مقدار برش‌ها' : 'داده‌های نمودار'"
        tabindex="0"
      >
        <ul class="chart-data">
          <li v-for="(entry, index) in entries" :key="index">
            <span v-if="isDoughnut" class="chart-swatch" :style="{ backgroundColor: colors[index % colors.length] }" aria-hidden="true"></span>
            <span class="chart-entry">
              <span>{{ entry.label }}</span><bdi>{{ entry.displayValue }}</bdi>
            </span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import {
  Chart, CategoryScale, LinearScale, LineController, LineElement, PointElement,
  BarElement, BarController, Tooltip, ArcElement, DoughnutController
} from 'chart.js'

Chart.register(
  LineController, LineElement, PointElement, CategoryScale, LinearScale,
  BarElement, BarController, Tooltip, ArcElement, DoughnutController
)

const props = defineProps({
  widget: { type: Object, required: true },
  data: { type: Array, default: () => [] }
})

const colors = [
  'rgba(59, 130, 246, 0.8)', 'rgba(16, 185, 129, 0.8)', 'rgba(245, 158, 11, 0.8)',
  'rgba(139, 92, 246, 0.8)', 'rgba(236, 72, 153, 0.8)'
]
const numberFormat = new Intl.NumberFormat('fa-IR', { maximumSignificantDigits: 21 })
const chartCanvas = ref(null)
const showDetails = ref(false)
let chartInstance = null
let themeObserver

const title = computed(() => props.widget.widgetTitle || 'نمودار آماری')
const settings = computed(() => {
  const raw = props.widget.widgetProps
  if (typeof raw !== 'string') return raw ?? {}
  try { return JSON.parse(raw) ?? {} } catch { return {} }
})

const chartType = computed(() => {
  const configured = settings.value.chartType
  if (configured === 'pie' || configured === 'doughnut') return 'doughnut'
  if (configured === 'line' || configured === 'bar') return configured
  const type = String(props.widget.widgetType ?? '').toUpperCase()
  if (type === 'CHART_PIE' || type === 'PIE') return 'doughnut'
  if (type === 'CHART_LINE' || type === 'LINE') return 'line'
  return 'bar'
})
const isDoughnut = computed(() => chartType.value === 'doughnut')
const chartTypeLabel = computed(() => isDoughnut.value ? 'نمودار دایره‌ای' : chartType.value === 'line' ? 'نمودار خطی' : 'نمودار ستونی')
const entries = computed(() => {
  const xField = settings.value.labels ?? settings.value.x ?? 'product_category'
  const yField = settings.value.data ?? settings.value.y ?? 'total_orders'
  return props.data.map(item => {
    const raw = item[yField]
    const value = raw == null ? null : Number(raw)
    return {
      label: String(item[xField] ?? 'نامشخص'),
      value: Number.isFinite(value) ? value : null,
      displayValue: raw == null ? '—' : typeof raw === 'number' ? numberFormat.format(raw) : String(raw)
    }
  })
})

function applySizing(options, dataset, type, { width, height }) {
  const isPie = type === 'doughnut'
  const factor = Math.max(0.35, Math.min(1, width / 340, height / 240))
  const fontSize = Math.max(11, Math.round(13 * factor))
  options.layout.padding = isPie
    ? Math.max(3, Math.round(12 * factor))
    : { left: Math.round(9 * factor), bottom: Math.round(10 * factor) }
  options.plugins.tooltip.padding = Math.max(4, Math.round(10 * factor))
  options.plugins.tooltip.titleFont.size = fontSize
  options.plugins.tooltip.bodyFont.size = fontSize
  dataset.borderWidth = Math.max(1, Math.round((type === 'line' ? 4 : 2) * factor))
  dataset.pointRadius = Math.max(2, Math.round(5 * factor))
  if (isPie) {
    dataset.hoverOffset = Math.round(24 * factor)
    dataset.clip = dataset.hoverOffset + 8
  } else {
    const ticksPadding = Math.max(2, Math.round(10 * factor))
    for (const axis of ['x', 'y']) {
      options.scales[axis].ticks.padding = ticksPadding
      options.scales[axis].ticks.font.size = fontSize
    }
  }
}

const depthPlugin = {
  id: 'chartDepth',
  beforeDatasetDraw(chart, { meta }) {
    const context = chart.ctx
    const depth = Math.min(8, Math.max(1, Math.round(chart.chartArea.height / 26)))
    for (let layer = depth; layer > 0; layer--) {
      context.save()
      context.translate(-layer * 0.65, layer)
      context.filter = 'brightness(' + (0.32 + 0.38 * (1 - layer / depth)) + ')'
      if (meta.dataset) meta.dataset.draw(context, chart.chartArea)
      for (const element of meta.data) {
        if (!element.hidden && !element.skip) element.draw(context, chart.chartArea)
      }
      context.restore()
    }
  }
}

function renderChart() {
  chartInstance?.destroy()
  chartInstance = null
  const canvas = chartCanvas.value
  if (!canvas || !entries.value.length) return

  const type = chartType.value
  const isPie = type === 'doughnut'
  const line = type === 'line'
  const dataset = {
    label: title.value,
    data: entries.value.map(entry => entry.value),
    backgroundColor: colors,
    borderColor: line ? '#93c5fd' : 'rgba(255,255,255,0.65)',
    pointBorderColor: '#dbeafe',
    clip: { left: 11, bottom: 15, right: 5, top: 5 },
    borderRadius: isPie ? 0 : 6
  }
  const theme = getComputedStyle(canvas)
  const color = name => theme.getPropertyValue(`--chart-${name}`).trim()
  const ticks = () => ({ padding: 0, color: color('text'), font: { family: 'Tahoma, sans-serif', size: 13 } })
  const options = {
    layout: {},
    responsive: true,
    maintainAspectRatio: false,
    onResize(chart, size) {
      applySizing(chart.config.options, chart.data.datasets[0], type, size)
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: color('tooltip-bg'),
        titleColor: color('text'),
        bodyColor: color('text'),
        borderColor: color('line'),
        borderWidth: 1,
        titleFont: { family: 'Tahoma, sans-serif', size: 13 },
        bodyFont: { family: 'Tahoma, sans-serif', size: 13 }
      }
    },
    scales: isPie ? {} : {
      x: { grid: { display: false }, border: { color: color('line') }, ticks: ticks() },
      y: { grid: { color: color('grid') }, border: { color: color('line') }, ticks: ticks() }
    }
  }
  applySizing(options, dataset, type, {
    width: canvas.parentElement.clientWidth,
    height: canvas.parentElement.clientHeight
  })
  chartInstance = new Chart(canvas, {
    plugins: [depthPlugin],
    type,
    data: { labels: entries.value.map(entry => entry.label), datasets: [dataset] },
    options
  })
}

onMounted(() => {
  renderChart()
  // Canvas pixels do not inherit CSS updates when the active theme changes.
  themeObserver = new MutationObserver(renderChart)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
})
watch([chartType, title, entries], renderChart, { flush: 'post' })
onBeforeUnmount(() => {
  themeObserver?.disconnect()
  chartInstance?.destroy()
})
</script>

<style scoped>
.chart-card {
  --chart-text: var(--ui-text, #f3f4f6);
  --chart-accent: #bfdbfe;
  --chart-accent-bg: #3b82f61a;
  --chart-accent-line: #3b82f646;
  --chart-line: #64748b;
  --chart-grid: #94a3b84d;
  --chart-details-bg: #15121e66;
  --chart-tooltip-bg: #1e1b26;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-width: 0;
  container-type: size;
  overflow: auto;
  border: 1px solid #1f2937;
  border-radius: 1rem;
  background: #292531;
  color: var(--chart-text);
  box-shadow: 0 8px 20px #0003;
}

:root[data-theme="light"] .chart-card {
  --chart-text: var(--ui-text, #182440);
  --chart-accent: var(--ui-focus, #075985);
  --chart-accent-bg: #e8f2fa;
  --chart-accent-line: #93b2cd;
  --chart-line: #64748b;
  --chart-grid: #aab6c8;
  --chart-details-bg: var(--ui-layer, #edf2f8);
  --chart-tooltip-bg: #fff;
  background: var(--ui-surface, #fff);
  border-color: var(--ui-line, #b6c4d8);
}

.chart-content {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  padding: .5rem;
  padding: clamp(.35rem, min(3cqi, 4cqb), 1rem);
  gap: clamp(.25rem, min(2cqi, 2.5cqb), .65rem);
}

.chart-header {
  display: flex;
  flex: none;
  align-items: center;
  flex-wrap: wrap;
  gap: .2rem .55rem;
  justify-content: space-between;
  overflow-wrap: anywhere;
}

.chart-header h3 {
  margin: 0;
  font-size: clamp(.85rem, min(4cqi, 5cqb), 1rem);
  font-weight: 700;
}

.chart-type {
  padding: .12em .5em;
  border: 1px solid var(--chart-accent-line);
  border-radius: 1rem;
  background: var(--chart-accent-bg);
  color: var(--chart-accent);
  font-size: clamp(.72rem, min(3cqi, 4cqb), .82rem);
}

.chart-pane {
  position: relative;
  flex: 1 1 0;
  min-height: 3.75rem;
  min-width: 0;
}

.chart-pane canvas {
  position: absolute;
  inset: 0;
  display: block;
}

.chart-details {
  flex: 0 0 auto;
  box-sizing: border-box;
  min-height: 1.85rem;
  max-height: 42%;
  min-width: 0;
  padding: .2rem;
  overflow: auto;
  border: 1px solid var(--ui-line, #ffffff20);
  border-radius: .6rem;
  background: var(--chart-details-bg);
}

.chart-data {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
  gap: .15rem .45rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: clamp(.75rem, min(3.5cqi, 4.75cqb), .88rem);
  line-height: 1.5;
}

.chart-data li {
  display: flex;
  align-items: baseline;
  gap: .35rem;
  min-width: 0;
  padding: .15rem .25rem;
}

.chart-swatch {
  flex: none;
  width: .65em;
  height: .65em;
  border: 1px solid #ffffff60;
  border-radius: 50%;
}

.chart-entry {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0 .45rem;
  min-width: 0;
  overflow-wrap: anywhere;
}

.chart-entry bdi { color: var(--chart-text); font-weight: 700; }

.chart-data-toggle {
  flex: none;
  align-self: flex-start;
  padding: .16em .5em;
  border: 1px solid var(--chart-accent-line);
  border-radius: .4rem;
  background: var(--chart-accent-bg);
  color: var(--chart-accent);
  font-size: clamp(.75rem, min(3.5cqi, 4.75cqb), .88rem);
  text-align: start;
  overflow-wrap: anywhere;
}

.chart-data-toggle:focus-visible,
.chart-details:focus-visible {
  outline: 2px solid var(--ui-focus, #93c5fd);
  outline-offset: -2px;
}
</style>
