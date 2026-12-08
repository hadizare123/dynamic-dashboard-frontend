<script>
// Inline 24×24 line art; no icon font, URL, or runtime asset request.
const subjects = {
  identity: 'M3 5h18v14H3z M6 15c0-3 6-3 6 0 M11 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M15 9h3m-3 4h3',
  team: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2z M3 5a3.5 3.5 0 0 0 0 7m18-7a3.5 3.5 0 0 1 0 7',
  employment: 'M3 7h18v13H3z M8 7V4h8v3 M3 11a18 18 0 0 0 18 0 M10 12v3h4v-3',
  education: 'M2 9l10-5 10 5-10 5z M6 11v5c3 3 9 3 12 0v-5 M22 9v7',
  attendance: 'M4 5h16a1 1 0 0 1 1 1v14H3V6a1 1 0 0 1 1-1z M7 3v4m10-4v4 M3 10h18 M7 14h2m5 0h2m-9 3h2',
  payroll: 'M3 7h18v12H3z M5 4h14 M15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M6 13h.1m11.9 0h.1',
  health: 'M8 7V4h8v3 M3 7h18v13H3z M12 10v7m-3.5-3.5h7',
  safety: 'M12 2 3.5 6v6c0 5 4 8 8.5 10 4.5-2 8.5-5 8.5-10V6z M8 12l3 3 5-6',
  documents: 'M3 6h7l2 3h9v11H3z M6 12h10m-10 4h7',
  equipment: 'M4 7l8-4 8 4v10l-8 4-8-4z M4 7l8 4 8-4m-8 4v10 M8 5l8 4',
}
const marks = {
  file: 'M3 1h6l3 3v9H3z M9 1v3h3 M5 7h5m-5 3h5',
  check: 'M2 7l3.5 4L12 3',
  plus: 'M7 2v10M2 7h10',
  minus: 'M2 7h10',
  clock: 'M13 7a6 6 0 1 1-12 0 6 6 0 0 1 12 0z M7 3.5V7l2 1.5',
  pen: 'M2 10l8-8 2 2-8 8-3 1z M8 4l2 2',
  arrows: 'M1 4h11L9 1m3 3L9 7 M13 10H2l3-3m-3 3 3 3',
  home: 'M1 6l6-5 6 5 M3 5v8h8V5 M6 13V9h2v4',
  phone: 'M3 2l2 3-1.5 1.5a10 10 0 0 0 4 4L9 9l3 2-1 2C5 13 1 9 1 3z',
  pin: 'M12 6c0 3-5 7-5 7S2 9 2 6a5 5 0 0 1 10 0z M8.5 6a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z',
  people: 'M9 4a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M2 12v-1a3 3 0 0 1 3-3h3a3 3 0 0 1 3 3v1 M11 2a2.5 2.5 0 0 1 0 4.5m1 2.5a3 3 0 0 1 1.5 3',
  heart: 'M7 12 2 7c-3-3 1-7 5-3 4-4 8 0 5 3z',
  star: 'M7 1l2 4 4 .5-3 3 .6 4L7 10.5 3.4 12.5l.6-4-3-3L5 5z',
  image: 'M1 2h12v10H1z M1 10l4-4 3 3 1.5-1.5L13 11 M9 5h.1',
  lock: 'M2 6h10v7H2z M4 6V4a3 3 0 0 1 6 0v2 M7 9v1',
  up: 'M7 12V2 M3 6l4-4 4 4',
  down: 'M7 2v10 M3 8l4 4 4-4',
  medal: 'M11 5a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 8l-1 5 4-2 4 2-1-5',
  chart: 'M2 2v10h11 M4 9V7m3 2V5m3 4V3',
  question: 'M4 4a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.1',
  mail: 'M1 3h12v8H1z M1 3l6 5 6-5',
  calendar: 'M1 3h12v10H1z M4 1v4m6-4v4 M1 7h12 M4 10h2',
  cross: 'M4.5 1h5v3.5H13v5H9.5V13h-5V9.5H1v-5h3.5z',
  warning: 'M7 1l6 11H1z M7 5v3m0 2h.1',
  tool: 'M12.5 2l-2.7 2.7-1.6-1.6L10.9.5a4 4 0 0 0-5.2 5.2L1 10.4a1.8 1.8 0 0 0 2.6 2.5l4.7-4.7a4 4 0 0 0 4.2-6.2z',
  laptop: 'M3 2h8v8H3z M3 10l-2 2h12l-2-2',
  key: 'M8 4a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M7 6l6 6m-4-4-2 2m4 0-2 2',
  box: 'M1 3h12v3H1z M2 6v7h10V6 M5 9h4',
  percent: 'M3 11l8-8 M5 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z M12 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z',
  money: 'M10 3H5a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H4 M7 1v12',
}
const groups = [
  ['identity', 'هویت و اطلاعات فردی', [
    ['card', 'کارت پرسنلی'], ['civil', 'شناسنامه', 'file'], ['national', 'کارت ملی', 'check'], ['picture', 'عکس پرسنلی', 'image'], ['address', 'نشانی محل سکونت', 'home'], ['contact', 'شماره تماس', 'phone'], ['family', 'اطلاعات خانوادگی', 'people'], ['marriage', 'سند ازدواج', 'heart'], ['military', 'کارت پایان خدمت', 'star'], ['privacy', 'اطلاعات محرمانه', 'lock'],
  ]],
  ['team', 'ساختار سازمانی و روابط کارکنان', [
    ['department', 'واحد سازمانی'], ['supervisor', 'سرپرست مستقیم', 'up'], ['transfer', 'انتقال بین واحدها', 'arrows'], ['performance', 'ارزیابی عملکرد', 'chart'], ['award', 'تشویق و تقدیر', 'medal'], ['complaint', 'شکایت پرسنلی', 'warning'], ['interview', 'مصاحبه کارکنان', 'question'], ['onboarding', 'ورود نیروی جدید', 'plus'], ['offboarding', 'خروج نیروی انسانی', 'down'], ['committee', 'عضویت در کمیته', 'check'],
  ]],
  ['employment', 'استخدام و احکام', [
    ['contract', 'قرارداد کار'], ['decree', 'حکم کارگزینی', 'file'], ['amendment', 'الحاقیه قرارداد', 'pen'], ['promotion', 'ارتقای شغلی', 'up'], ['renewal', 'تمدید قرارداد', 'calendar'], ['termination', 'خاتمه همکاری', 'minus'], ['probation', 'دوره آزمایشی', 'clock'], ['commitment', 'تعهدنامه', 'check'], ['assignment', 'ابلاغ سمت', 'mail'], ['posting', 'محل خدمت', 'pin'],
  ]],
  ['education', 'تحصیلات و آموزش', [
    ['degree', 'مدرک تحصیلی'], ['transcript', 'ریز نمرات', 'file'], ['certificate', 'گواهینامه دوره', 'medal'], ['workshop', 'کارگاه آموزشی', 'people'], ['exam', 'آزمون آموزشی', 'pen'], ['hours', 'ساعات آموزش', 'clock'], ['license', 'مجوز حرفه‌ای', 'check'], ['plan', 'برنامه آموزشی', 'calendar'], ['skills', 'مهارت تخصصی', 'star'], ['tuition', 'هزینه آموزش', 'money'],
  ]],
  ['attendance', 'حضور، مرخصی و مأموریت', [
    ['calendar', 'تقویم کاری'], ['timesheet', 'کارکرد ماهانه', 'clock'], ['annual', 'مرخصی استحقاقی', 'check'], ['sick', 'مرخصی استعلاجی', 'cross'], ['unpaid', 'مرخصی بدون حقوق', 'minus'], ['overtime', 'اضافه‌کاری', 'plus'], ['mission', 'مأموریت اداری', 'pin'], ['remote', 'دورکاری', 'home'], ['shift', 'جابه‌جایی شیفت', 'arrows'], ['absence', 'غیبت و تأخیر', 'warning'],
  ]],
  ['payroll', 'حقوق، مزایا و کسورات', [
    ['payslip', 'فیش حقوقی'], ['bonus', 'پاداش و عیدی', 'star'], ['tax', 'مالیات حقوق', 'percent'], ['deduction', 'کسورات حقوق', 'minus'], ['allowance', 'مزایای رفاهی', 'plus'], ['bank', 'اطلاعات حساب بانکی', 'lock'], ['loan', 'وام پرسنلی', 'file'], ['settlement', 'تسویه‌حساب', 'check'], ['pension', 'حقوق بازنشستگی', 'clock'], ['expenses', 'بازپرداخت هزینه‌ها', 'arrows'],
  ]],
  ['health', 'سلامت و بیمه', [
    ['medical', 'پرونده پزشکی'], ['basic', 'بیمه پایه', 'file'], ['supplementary', 'بیمه تکمیلی', 'plus'], ['dependants', 'افراد تحت تکفل', 'people'], ['checkup', 'معاینه دوره‌ای', 'calendar'], ['vaccination', 'واکسیناسیون', 'cross'], ['fitness', 'تأیید سلامت شغلی', 'check'], ['emergency', 'تماس اضطراری', 'phone'], ['medical-cost', 'هزینه درمان', 'money'], ['history', 'سابقه بیمه', 'clock'],
  ]],
  ['safety', 'ایمنی، حراست و انضباط', [
    ['protection', 'حفاظت و ایمنی'], ['incident', 'گزارش حادثه', 'warning'], ['clearance', 'تأییدیه حراست', 'check'], ['nda', 'توافق محرمانگی', 'lock'], ['discipline', 'اخطار انضباطی', 'minus'], ['evacuation', 'تخلیه اضطراری', 'arrows'], ['safety-training', 'دوره ایمنی', 'medal'], ['first-aid', 'کمک‌های اولیه', 'cross'], ['inspection', 'بازرسی محیط کار', 'calendar'], ['access', 'مجوز ورود', 'key'],
  ]],
  ['documents', 'اسناد، فرم‌ها و مکاتبات', [
    ['folder', 'پوشه اسناد'], ['correspondence', 'مکاتبات اداری', 'mail'], ['form', 'فرم درخواست', 'pen'], ['scan', 'اسکن مدرک', 'image'], ['minutes', 'صورت‌جلسه', 'people'], ['inbox', 'نامه ورودی', 'down'], ['outbox', 'نامه خروجی', 'up'], ['approved', 'مدرک تأییدشده', 'check'], ['confidential', 'سند طبقه‌بندی‌شده', 'lock'], ['archive', 'بایگانی راکد', 'box'],
  ]],
  ['equipment', 'تجهیزات و تحویل اموال', [
    ['asset', 'اموال سازمانی'], ['device', 'رایانه و تجهیزات IT', 'laptop'], ['accessory', 'ابزار کار', 'tool'], ['delivery', 'تحویل تجهیزات', 'down'], ['return', 'عودت اموال', 'up'], ['inventory', 'موجودی انبار', 'file'], ['custody', 'رسید تحویل اموال', 'check'], ['replacement', 'تعویض تجهیزات', 'arrows'], ['damaged', 'خرابی یا کسری اموال', 'warning'], ['keys', 'تحویل کلید', 'key'],
  ]],
]
export const categoryIconGroups = groups.map(([group, label, icons]) => ({
  label, icons: icons.map(([key, name, mark]) => ({ id: `${group}-${key}`, name, subject: subjects[group], mark: marks[mark] })),
}))
export const categoryIcons = new Map(categoryIconGroups.flatMap(({ icons }) => icons.map(icon => [icon.id, icon])))
</script>

<script setup>
import { computed } from 'vue'
const props = defineProps({ name: { type: String, default: null } })
const icon = computed(() => categoryIcons.get(props.name))
</script>

<template>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path v-if="!icon?.mark" :d="icon?.subject || subjects.documents" />
    <template v-else>
      <path :d="icon.subject" transform="translate(.5 .5) scale(.75)" />
      <circle cx="17.25" cy="17.25" r="6.35" class="fill-[#211e28]" />
      <path :d="icon.mark" transform="translate(13 13) scale(.61)" stroke-width="2" />
    </template>
  </svg>
</template>
