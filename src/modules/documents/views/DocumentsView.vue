<script setup>
import ArchiveBranch from '../components/ArchiveBranch.vue'
import { useArchive } from '../composables/useArchive'
const { personnelSearch, treePage, treePages, total, expand, openFile, nodes, search, kind, selected, loading, error, demo, viewer, activeFile, failed, page, needle, filteredTree, files, pages, visible, url, load, choose, close } = useArchive()
</script>
<template>
  <main dir="rtl" class="min-h-screen bg-[#17151c] px-5 py-8 text-slate-100 sm:px-10">
    <div class="mx-auto max-w-6xl">
      <header class="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <h1 class="text-xl font-bold">سامانه بایگانی اسناد</h1>
        <router-link to="/systems" class="rounded-xl border border-white/15 px-4 py-2 text-sm text-violet-200 hover:bg-white/5">بازگشت به انتخاب سامانه</router-link>
      </header>
      <p v-if="demo" class="my-4 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200">بایگانی آزمایشی — همهٔ شناسه‌ها، نام‌ها و مدارک ساختگی‌اند.</p>
      <div class="my-5 flex flex-wrap gap-3">
        <input v-model="search" type="search" aria-label="جستجوی پرسنل و اسناد" placeholder="جستجو در اسناد پرسنل بازشده…" class="min-w-48 flex-1 rounded-xl border border-slate-500 bg-[#252131] px-4 py-3 focus:ring-2 focus:ring-violet-400" />
        <select v-model="kind" aria-label="نوع سند" class="rounded-xl bg-[#252131] px-4"><option value="all">همهٔ فایل‌ها</option><option value="pdf">PDF</option><option value="image">تصاویر</option></select>
        <button type="button" :disabled="loading" @click="load" class="rounded-xl border border-white/20 px-4 py-2">بازخوانی</button>
      </div>
      <p v-if="error" role="alert" class="my-4 text-rose-300">{{ error }}</p>
      <p v-if="loading" role="status">در حال خواندن بایگانی…</p>
      <div class="grid items-start gap-5 lg:grid-cols-[300px_1fr]">
        <aside class="max-h-[75vh] overflow-auto rounded-2xl border border-white/10 bg-[#211e28] p-4">
          <button @click="selected = null" class="mb-3 w-full rounded-lg bg-violet-500/10 p-3 text-right text-violet-200">همهٔ پرسنل · {{ total.toLocaleString('fa-IR') }} پرسنل</button>
          <input v-model="personnelSearch" type="search" placeholder="کد ملی یا نام پرسنل…" aria-label="جستجوی همه پرسنل" class="mb-3 w-full rounded-lg border border-slate-500 bg-[#252131] p-3 text-sm" />
          <ArchiveBranch :nodes="filteredTree" :selected="selected?.path" :searching="!!needle || kind !== 'all'" @select="choose" @expand="expand" />
          <p v-if="!filteredTree.length" class="p-3 text-sm text-slate-400">موردی پیدا نشد.</p>
        <nav v-if="treePages > 1" class="sticky bottom-0 mt-3 flex items-center justify-between gap-2 border-t border-white/10 bg-[#211e28] py-3 text-sm" aria-label="صفحه‌بندی پرسنل">
            <button :disabled="treePage <= 1 || loading" @click="load(treePage - 1)" class="rounded border border-white/20 px-2 py-1 disabled:opacity-40">قبلی</button>
            <span>{{ treePage.toLocaleString('fa-IR') }} از {{ treePages.toLocaleString('fa-IR') }}</span>
            <button :disabled="treePage >= treePages || loading" @click="load(treePage + 1)" class="rounded border border-white/20 px-2 py-1 disabled:opacity-40">بعدی</button>
          </nav>
          <p class="mt-2 text-xs text-slate-400">۵۰ پرسنل در هر صفحه؛ برای دریافت اسناد، پوشه پرسنل را باز کنید.</p>
        </aside>
        <section class="min-w-0 rounded-2xl border border-white/10 bg-[#211e28] p-5">
          <div class="mb-5 flex flex-wrap justify-between gap-2"><h2 class="break-words font-bold">{{ selected?.path || 'اسناد پرسنل بازشده' }}</h2><span class="text-sm text-slate-400">{{ files.length }} سند</span></div>
          <p v-if="!files.length" class="py-16 text-center text-slate-400">سندی مطابق فیلترها یافت نشد.</p>
          <div class="grid grid-cols-2 gap-4 xl:grid-cols-3">
            <button v-for="file in visible" :key="file.path" @click="openFile(file)" class="overflow-hidden rounded-xl border border-white/10 text-right hover:border-violet-400 focus-visible:outline focus-visible:outline-violet-400">
              <div class="flex h-40 items-center justify-center bg-white/5 p-2"><img v-if="!failed[file.path]" :src="url(file,'thumbnail')" :alt="'پیش‌نمایش ' + file.name" loading="lazy" class="h-full w-full object-contain" @error="failed[file.path] = true" /><span v-else class="text-sm text-slate-400">پیش‌نمایش در دسترس نیست</span></div>
              <div class="p-3"><span class="text-xs uppercase text-violet-300">{{ file.extension }} · {{ Math.ceil(file.size/1024) }} KB</span><h3 class="mt-2 break-words text-sm font-semibold">{{ file.name }}</h3><p class="mt-2 break-words text-xs leading-5 text-slate-500">{{ file.path.split('/').slice(0,-1).join(' / ') }}</p></div>
            </button>
          </div>
          <nav v-if="pages > 1" class="mt-5 flex justify-center gap-4" aria-label="صفحه‌بندی"><button :disabled="page === 1" @click="page--">قبلی</button><span>{{ page }} / {{ pages }}</span><button :disabled="page === pages" @click="page++">بعدی</button></nav>
        </section>
      </div>
      <dialog ref="viewer" @cancel.prevent="close" @click.self="close" class="fixed inset-0 m-auto h-[90vh] w-[94vw] max-w-6xl rounded-2xl border border-white/20 bg-[#211e28] p-0 text-white backdrop:bg-black/80">
        <div v-if="activeFile" class="flex h-full flex-col">
          <header class="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 p-4"><h2 class="truncate font-bold">{{ activeFile.name }}</h2><div class="flex shrink-0 gap-4"><a :href="url(activeFile,'file')" target="_blank" rel="noopener" class="text-sm text-violet-300">پنجرهٔ جدید</a><button autofocus aria-label="بستن سند" @click="close">✕</button></div></header>
          <iframe v-if="activeFile.extension === 'pdf'" :src="url(activeFile,'file')" :title="activeFile.name" class="min-h-0 w-full flex-1 bg-white" />
          <div v-else class="min-h-0 flex-1 overflow-auto p-4"><img :src="url(activeFile,'file')" :alt="activeFile.name" class="mx-auto max-w-full" /></div>
        </div>
      </dialog>
    </div>
  </main>
</template>
