# ماژول بایگانی اسناد

- `routes.js`: ثبت مسیر `/documents` در مسیریاب اصلی.
- `views/DocumentsView.vue`: چیدمان صفحه و نمایش کامل سند.
- `components/ArchiveBranch.vue`: درخت بازگشتی پوشه‌ها و اسناد.
- `composables/useArchive.js`: وضعیت صفحه، فیلتر، انتخاب پوشه و صفحه‌بندی.
- `api/documentsApi.js`: ارتباط با API بایگانی و آدرس فایل/پیش‌نمایش.

تنها وابستگی مشترک، `src/api/authApi.js` برای نشست ورود است.
این ماژول از کامپوننت‌ها یا API داشبورد استفاده نمی‌کند.
داشبورد فعلی در `src/components/dashboard` و صفحه‌های Dashboard در `src/views` قرار دارد.
ورود و انتخاب سامانه، امکانات مشترک در `src/views/LoginView.vue` و `SystemsView.vue` هستند.
