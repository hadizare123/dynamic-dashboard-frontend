<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, useId, watch } from 'vue'

const props = defineProps({
  schema: { type: Array, required: true },
  modelValue: { type: Object, required: true },
  nativeRequired: { type: Boolean, default: false },
  showRequiredErrors: { type: Boolean, default: false },
})

const fieldId = useId()

const emit = defineEmits(['update:modelValue'])

const dayMs = 86_400_000
// Start at the Persian epoch to keep the calendar search in positive years.
const firstDay = Date.parse('0622-03-21T00:00:00Z') / dayMs
const lastDay = Date.parse('9999-12-31T00:00:00Z') / dayMs
const isoPattern = /^\d{4}-\d{2}-\d{2}$/
const persianDigits = '۰۱۲۳۴۵۶۷۸۹'
const arabicDigits = '٠١٢٣٤٥٦٧٨٩'
const monthNames = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
]
const weekdays = [
  ['ش', 'شنبه'], ['ی', 'یکشنبه'], ['د', 'دوشنبه'], ['س', 'سه‌شنبه'],
  ['چ', 'چهارشنبه'], ['پ', 'پنجشنبه'], ['ج', 'جمعه']
]
const formatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', {
  calendar: 'persian', numberingSystem: 'latn', timeZone: 'UTC',
  year: 'numeric', month: 'numeric', day: 'numeric'
})

const edits = reactive(new Map())
const openName = ref(null)
const visibleMonth = ref(null)
const calendarDialog = ref(null)
let calendarTrigger = null
let calendarAnchor = null
let stopTrackingCalendar = null

const activeParameter = computed(() => props.schema.find(parameter => parameter.name === openName.value))
const selectedDay = computed(() => activeParameter.value ? fromIso(valueFor(activeParameter.value.name)) : null)

function toLatin(text) {
  return text.replace(/[۰-۹٠-٩]/g, digit =>
    String(Math.max(persianDigits.indexOf(digit), arabicDigits.indexOf(digit))))
}

function toPersian(text) {
  return String(text).replace(/\d/g, digit => persianDigits[Number(digit)])
}

function pad(value, length = 2) {
  return String(value).padStart(length, '0')
}

function persianParts(epochDay) {
  const parts = {}
  for (const { type, value } of formatter.formatToParts(epochDay * dayMs)) {
    if (type === 'year' || type === 'month' || type === 'day') parts[type] = Number(value)
  }
  return parts
}

function dateKey({ year, month, day }) {
  return year * 10000 + month * 100 + day
}

// Find the first UTC day at or after the given Persian date. Matching the
// result exactly rejects dates such as 31 Mehr or 30 Esfand in a common year.
function lowerBound(year, month, day) {
  const key = dateKey({ year, month, day })
  let low = firstDay
  let high = lastDay + 1
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if (dateKey(persianParts(mid)) < key) low = mid + 1
    else high = mid
  }
  return low
}

function toIso(epochDay) {
  return new Date(epochDay * dayMs).toISOString().slice(0, 10)
}

function fromIso(value) {
  if (typeof value !== 'string' || !isoPattern.test(value)) return null
  const epochDay = Date.parse(`${value}T00:00:00Z`) / dayMs
  return epochDay >= firstDay && epochDay <= lastDay && toIso(epochDay) === value
    ? epochDay
    : null
}

function parseInput(text) {
  const parts = /^(\d{1,4})\s*[/-]\s*(\d{1,2})\s*[/-]\s*(\d{1,2})$/.exec(toLatin(text).trim())
  if (!parts) return null
  const [, year, month, day] = parts.map(Number)
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return null
  const epochDay = lowerBound(year, month, day)
  return epochDay <= lastDay && dateKey(persianParts(epochDay)) === dateKey({ year, month, day })
    ? epochDay
    : null
}

function displayDate(epochDay) {
  const { year, month, day } = persianParts(epochDay)
  return toPersian(`${pad(year, 4)}/${pad(month)}/${pad(day)}`)
}

function today() {
  const now = new Date()
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / dayMs
}

function valueFor(name) {
  return Object.hasOwn(props.modelValue, name) ? props.modelValue[name] ?? '' : ''
}

function textFor(name) {
  const value = valueFor(name)
  const edit = edits.get(name)
  if (edit?.value === value) return edit.text
  const epochDay = fromIso(value)
  return epochDay === null ? toPersian(value) : displayDate(epochDay)
}

function errorFor(name) {
  const value = valueFor(name)
  return value && fromIso(value) === null ? 'تاریخ شمسی معتبر وارد کنید؛ مثلاً ۱۴۰۵/۰۹/۰۸.' : ''
}

function fieldError(parameter) {
  if (props.showRequiredErrors && parameter.required && !valueFor(parameter.name)) {
    return `${parameter.label} الزامی است.`
  }
  return errorFor(parameter.name)
}

const vValidity = {
  mounted: (input, binding) => input.setCustomValidity(binding.value),
  updated: (input, binding) => input.setCustomValidity(binding.value)
}

function update(name, text, epochDay) {
  // Valid dates still reach the existing API validator as Gregorian ISO.
  // Keep invalid non-empty drafts invalid (never treat them as a cleared optional field).
  const value = epochDay !== null ? toIso(epochDay) : text.trim()
  edits.set(name, { value, text })
  emit('update:modelValue', { ...props.modelValue, [name]: value })
}

function onInput(name, event) {
  if (event.isComposing) return
  const input = event.target
  const { selectionStart, selectionEnd } = input
  const text = toPersian(toLatin(input.value)).replace(/-/g, '/')
  if (input.value !== text) {
    input.value = text
    input.setSelectionRange(selectionStart, selectionEnd)
  }
  const epochDay = parseInput(text)
  update(name, text, epochDay)
  if (openName.value === name && epochDay !== null) visibleMonth.value = persianParts(epochDay)
}

function formatOnBlur(name) {
  const epochDay = fromIso(valueFor(name))
  if (epochDay !== null) edits.set(name, { value: valueFor(name), text: displayDate(epochDay) })
}

async function toggleCalendar(name, event) {
  if (openName.value === name) {
    closeCalendar()
    return
  }
  calendarTrigger = event.currentTarget
  calendarAnchor = calendarTrigger.closest('[data-calendar-anchor]') ?? calendarTrigger
  visibleMonth.value = persianParts(fromIso(valueFor(name)) ?? today())
  openName.value = name
  await nextTick()
  const dialog = calendarDialog.value
  if (openName.value !== name || !dialog?.isConnected || dialog.open) return
  dialog.showModal()
  positionCalendar()
  startTrackingCalendar()
}

function calendarPlacement(anchor, viewport, width, fullHeight) {
  const margin = 8
  const gap = 6
  const leftEdge = viewport.left + margin
  const topEdge = viewport.top + margin
  const rightEdge = viewport.left + viewport.width - margin
  const bottomEdge = viewport.top + viewport.height - margin
  const availableHeight = Math.max(1, bottomEdge - topEdge)
  const below = bottomEdge - (anchor.bottom + gap)
  const above = anchor.top - gap - topEdge
  const openAbove = below < fullHeight && (above >= fullHeight || above > below)
  const room = openAbove ? above : below
  // On very short viewports, overlap the field rather than show only a sliver.
  const maxHeight = room >= Math.min(180, fullHeight)
    ? Math.min(room, availableHeight)
    : availableHeight
  const height = Math.min(fullHeight, maxHeight)
  const preferredTop = openAbove ? anchor.top - gap - height : anchor.bottom + gap
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max))
  return {
    left: clamp(anchor.right - width, leftEdge, rightEdge - width),
    top: clamp(preferredTop, topEdge, bottomEdge - height),
    maxHeight
  }
}

function positionCalendar() {
  const dialog = calendarDialog.value
  if (!dialog?.open || !calendarAnchor?.isConnected || !dialog.firstElementChild) return
  const visual = window.visualViewport
  const viewport = {
    left: visual?.offsetLeft ?? 0,
    top: visual?.offsetTop ?? 0,
    width: visual?.width ?? document.documentElement.clientWidth,
    height: visual?.height ?? document.documentElement.clientHeight
  }
  dialog.style.maxWidth = `${Math.max(1, viewport.width - 16)}px`
  const fullHeight = dialog.firstElementChild.offsetHeight + dialog.offsetHeight - dialog.clientHeight
  const placement = calendarPlacement(calendarAnchor.getBoundingClientRect(), viewport, dialog.offsetWidth, fullHeight)
  dialog.style.left = `${placement.left}px`
  dialog.style.top = `${placement.top}px`
  dialog.style.maxHeight = `${placement.maxHeight}px`
}

function startTrackingCalendar() {
  stopTrackingCalendar?.()
  let frame = null
  const schedule = () => {
    if (frame !== null) return
    frame = window.requestAnimationFrame(() => {
      frame = null
      positionCalendar()
    })
  }
  const visual = window.visualViewport
  window.addEventListener('resize', schedule)
  window.addEventListener('scroll', schedule, { capture: true, passive: true })
  visual?.addEventListener('resize', schedule)
  visual?.addEventListener('scroll', schedule)
  stopTrackingCalendar = () => {
    window.removeEventListener('resize', schedule)
    window.removeEventListener('scroll', schedule, true)
    visual?.removeEventListener('resize', schedule)
    visual?.removeEventListener('scroll', schedule)
    if (frame !== null) window.cancelAnimationFrame(frame)
    stopTrackingCalendar = null
  }
}

watch(visibleMonth, positionCalendar, { flush: 'post' })
onBeforeUnmount(() => stopTrackingCalendar?.())

function moveMonth({ year, month }, offset) {
  const index = year * 12 + month - 1 + offset
  return { year: Math.floor(index / 12), month: index % 12 + 1 }
}

const maxMonth = persianParts(lastDay)
function canMove(offset) {
  if (!visibleMonth.value) return false
  const { year, month } = moveMonth(visibleMonth.value, offset)
  return year >= 1 && year * 12 + month <= maxMonth.year * 12 + maxMonth.month
}

function navigate(offset) {
  if (canMove(offset)) visibleMonth.value = moveMonth(visibleMonth.value, offset)
}

const cells = computed(() => {
  if (!visibleMonth.value) return []
  const { year, month } = visibleMonth.value
  const first = lowerBound(year, month, 1)
  const next = moveMonth(visibleMonth.value, 1)
  const end = lowerBound(next.year, next.month, 1)
  const leading = ((first + 5) % 7 + 7) % 7 // Saturday is column zero.
  return [
    ...Array.from({ length: leading }, (_, index) => ({ key: `empty-${index}` })),
    ...Array.from({ length: end - first }, (_, index) => ({
      key: `day-${index + 1}`, day: index + 1, epochDay: first + index
    }))
  ]
})

function selectDay(epochDay) {
  if (!activeParameter.value) return
  update(activeParameter.value.name, displayDate(epochDay), epochDay)
  closeCalendar()
}

function closeCalendar() {
  stopTrackingCalendar?.()
  if (calendarDialog.value?.open) calendarDialog.value.close()
  openName.value = null
  calendarTrigger?.focus({ preventScroll: true })
  calendarTrigger = null
  calendarAnchor = null
}
</script>

<template>
  <div dir="rtl" lang="fa" class="date-fields">
    <div v-for="parameter in schema" :key="parameter.name" class="date-field">
      <div data-calendar-anchor class="date-field-row">
        <label class="date-field-label">
          <span class="date-field-caption">
            {{ parameter.label }}
            <span v-if="parameter.required" class="date-field-required" aria-hidden="true">*</span>
          </span>
          <input
            v-validity="errorFor(parameter.name)"
            type="text"
            dir="ltr"
            inputmode="text"
            autocomplete="off"
            spellcheck="false"
            :placeholder="parameter.required ? '۱۴۰۵/۰۹/۰۸' : undefined"
            :name="parameter.name"
            :required="nativeRequired && parameter.required"
            :aria-required="parameter.required"
            :aria-invalid="Boolean(fieldError(parameter))"
            :aria-describedby="fieldError(parameter) ? `${fieldId}-${parameter.name}-error` : undefined"
            :value="textFor(parameter.name)"
            class="date-field-input"
            @input="onInput(parameter.name, $event)"
            @compositionend="onInput(parameter.name, $event)"
            @blur="formatOnBlur(parameter.name)"
          />
        </label>
        <button
          type="button"
          aria-haspopup="dialog"
          :aria-expanded="openName === parameter.name"
          :aria-label="`${openName === parameter.name ? 'بستن' : 'باز کردن'} تقویم شمسی: ${parameter.label}`"
          :title="openName === parameter.name ? 'بستن تقویم شمسی' : 'باز کردن تقویم شمسی'"
          class="date-calendar-trigger"
          @click="toggleCalendar(parameter.name, $event)"
          @keydown.enter.stop
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>
      <p v-if="fieldError(parameter)" :id="`${fieldId}-${parameter.name}-error`" class="date-field-error" role="status">
        {{ fieldError(parameter) }}
      </p>
    </div>
  </div>

  <Teleport to="body">
    <dialog
      ref="calendarDialog"
      dir="rtl"
      lang="fa"
      :aria-label="activeParameter ? `تقویم شمسی: ${activeParameter.label}` : 'تقویم شمسی'"
      class="date-calendar-dialog"
      @click.self="closeCalendar"
      @cancel.prevent.stop="closeCalendar"
      @keydown.esc.stop
      @keydown.enter.stop
    >
      <div v-if="activeParameter && visibleMonth">
        <header class="date-calendar-header">
          <svg class="date-calendar-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="6" width="16" height="14" rx="3" />
            <path d="M8 4v4m8-4v4M4 11h16m-11 4h.01m3 0h.01m3 0h.01" />
          </svg>
          <div class="date-calendar-title">
            <h2>تقویم شمسی</h2>
            <p>{{ activeParameter.label }}</p>
          </div>
          <button type="button" aria-label="بستن تقویم" autofocus
            class="date-calendar-control" @click="closeCalendar">×</button>
        </header>
        <section class="date-calendar-body">
          <div class="date-calendar-nav">
            <button type="button" aria-label="ماه قبل" :disabled="!canMove(-1)"
              class="date-calendar-control" @click="navigate(-1)">
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m8 5 5 5-5 5" /></svg>
            </button>
            <span aria-live="polite" class="date-calendar-month">
              {{ monthNames[visibleMonth.month - 1] }} {{ toPersian(visibleMonth.year) }}
            </span>
            <button type="button" aria-label="ماه بعد" :disabled="!canMove(1)"
              class="date-calendar-control" @click="navigate(1)">
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 5-5 5 5 5" /></svg>
            </button>
          </div>
          <div class="date-calendar-grid">
            <abbr v-for="[short, full] in weekdays" :key="full" :title="full" class="date-calendar-weekday">
              {{ short }}
            </abbr>
            <template v-for="cell in cells" :key="cell.key">
              <span v-if="cell.day === undefined" aria-hidden="true"></span>
              <button v-else type="button"
                :aria-label="`${toPersian(cell.day)} ${monthNames[visibleMonth.month - 1]} ${toPersian(visibleMonth.year)}`"
                :aria-pressed="selectedDay === cell.epochDay"
                :aria-current="today() === cell.epochDay ? 'date' : undefined"
                class="date-calendar-day"
                @click="selectDay(cell.epochDay)"
              >{{ toPersian(cell.day) }}</button>
            </template>
          </div>
          <footer class="date-calendar-footer">
            <button type="button" class="date-calendar-today" @click="selectDay(today())">انتخاب امروز</button>
          </footer>
        </section>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.date-fields {
  --date-control-size: 2.25rem;
  display: flex;
  flex-wrap: wrap;
  align-items: start;
  gap: .75rem;
  min-width: 0;
  color: var(--ui-text, #eef2ff);
  font-size: .875rem;
}

.date-field {
  flex: 1 1 9rem;
  min-width: 0;
  max-width: min(100%, 13.75rem);
}

.date-field-row {
  display: flex;
  align-items: end;
  gap: .375rem;
}

.date-field-label {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: .25rem;
}

.date-field-caption { font-weight: 650; }
.date-field-error { font-size: .75rem; font-weight: 400; }
.date-field-input::placeholder { color: var(--ui-muted, #aab4ca); }
.date-field-required, .date-field-error { color: var(--ui-danger, #fb7185); }
.date-field-error { margin: .25rem 0 0; }

.date-field-input {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  min-height: var(--date-control-size);
  padding: 0 .5rem;
  border: 1px solid var(--ui-line, #53617a);
  border-radius: .5rem;
  background: var(--entry-background, var(--ui-layer, #17151c));
  color: inherit;
  font: inherit;
  text-align: right;
}

.date-field-input:focus-visible {
  border-color: var(--ui-focus, #7dd3fc);
  outline: 2px solid var(--ui-focus, #7dd3fc);
  outline-offset: 1px;
}

.date-field-input[aria-invalid='true'] { border-color: var(--ui-danger, #fb7185); }

/* The calendar and its trigger keep the reference palette in both app themes. */
.date-calendar-trigger {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--date-control-size);
  height: var(--date-control-size);
  padding: 0;
  border: 1px solid #47426e;
  border-radius: .5rem;
  cursor: pointer;
  background: linear-gradient(145deg, #24254a, #30204a);
  color: #ddd6fe;
}

.date-calendar-trigger svg { width: 1.25rem; height: 1.25rem; }

.date-calendar-trigger:is(:hover, [aria-expanded='true']) {
  border-color: #a78bfa;
  background: linear-gradient(145deg, #37367a, #542e75);
  color: #fff;
}

.date-calendar-dialog {
  position: fixed;
  inset: 0 auto auto 0;
  box-sizing: border-box;
  margin: 0;
  width: 18rem;
  max-width: calc(100% - 1rem);
  max-height: calc(100% - 1rem);
  padding: 0;
  overflow: auto;
  overscroll-behavior: contain;
  border: 1px solid #504574;
  border-radius: 1rem;
  color-scheme: dark;
  background: #161527;
  color: #f5f3ff;
  box-shadow: 0 20px 65px #070511b3, 0 0 30px #7c3aed29;
}

.date-calendar-dialog::backdrop {
  background: rgb(10 8 24 / 18%);
}

.date-calendar-header {
  display: flex;
  align-items: center;
  gap: .5rem;
  padding: .55rem .65rem;
  border-bottom: 1px solid #ffffff26;
  background: linear-gradient(120deg, #253d7e, #49278a 58%, #642773);
}

.date-calendar-icon {
  flex: none;
  box-sizing: border-box;
  width: 2rem;
  height: 2rem;
  padding: .35rem;
  border: 1px solid #ffffff38;
  border-radius: .8rem;
  background: #ffffff1a;
  color: #eee6ff;
}

.date-calendar-title {
  min-width: 0;
  flex: 1;
  overflow-wrap: anywhere;
}

.date-calendar-title h2 {
  margin: 0;
  font-size: 1rem;
  font-weight: 750;
}

.date-calendar-title p {
  margin: .15rem 0 0;
  color: #e3d8ff;
  font-size: .75rem;
}

.date-calendar-body {
  padding: .55rem .65rem;
}

.date-calendar-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: .4rem;
  margin-bottom: .35rem;
}

.date-calendar-month {
  color: #e5defc;
  font-size: .9rem;
  font-weight: 750;
  text-align: center;
}

.date-calendar-control {
  display: grid;
  flex: none;
  width: 1.75rem;
  height: 1.75rem;
  place-items: center;
  border: 1px solid #c4b5fd3b;
  border-radius: .6rem;
  background: #c4b5fd12;
  color: #f0e8ff;
  font-size: 1.4rem;
  line-height: 1;
  cursor: pointer;
}

.date-calendar-control svg {
  width: 1rem;
  height: 1rem;
}

.date-calendar-control:enabled:hover,
.date-calendar-today:hover {
  background: #c4b5fd35;
}

.date-calendar-control:disabled {
  opacity: .4;
  cursor: default;
}

.date-calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: .18rem;
  text-align: center;
}

.date-calendar-weekday {
  padding: .15rem 0;
  color: #afa8cc;
  font-size: .75rem;
  text-decoration: none;
}

.date-calendar-day {
  position: relative;
  min-height: 1.875rem;
  padding: 0;
  border: 1px solid transparent;
  border-radius: .5rem;
  color: #f0ecfc;
  font-size: .875rem;
  cursor: pointer;
}

.date-calendar-grid > :nth-child(7n) {
  color: #f9a8d4;
}

.date-calendar-day:hover {
  background: #c4b5fd25;
}

.date-calendar-day[aria-current='date'] {
  border-color: #67e8f9;
}

.date-calendar-day[aria-current='date']::after {
  position: absolute;
  right: calc(50% - 2px);
  bottom: 3px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #a5f3fc;
  content: '';
}

.date-calendar-day[aria-pressed='true'] {
  background: linear-gradient(145deg, #4f46e5, #7e22ce);
  box-shadow: 0 3px 10px #713fee55;
  color: #fff;
  font-weight: 750;
}

.date-calendar-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: .5rem;
  padding-top: .4rem;
  border-top: 1px solid #c4b5fd29;
}

.date-calendar-today {
  padding: .25rem .6rem;
  border: 1px solid #c4b5fd44;
  border-radius: .6rem;
  background: #c4b5fd14;
  color: #e5d9ff;
  font-size: .8rem;
  font-weight: 650;
  cursor: pointer;
}

.date-calendar-dialog button:focus-visible {
  outline: 2px solid #a5f3fc;
  outline-offset: 2px;
}

.date-calendar-trigger:focus-visible {
  outline: 2px solid var(--ui-focus, #a5f3fc);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: no-preference) {
  .date-calendar-dialog[open] {
    animation: date-calendar-appear 160ms ease-out both;
  }

  @keyframes date-calendar-appear {
    from { opacity: 0; transform: translateY(6px) scale(.98); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
}
</style>
