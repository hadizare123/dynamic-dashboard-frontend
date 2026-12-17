<template>
  <main class="archive-home" dir="rtl">
    <section class="archive-home__hero" aria-labelledby="archive-home-title">
      <div class="archive-home__content">
        <span class="archive-home__eyebrow">بایگانی اسناد</span>
        <h1 id="archive-home-title">به بایگانی خوش آمدید</h1>
        <p>برای شروع، بخش موردنظر خود را از منوی کنار صفحه انتخاب کنید.</p>
      </div>

      <div class="archive-home__art" aria-hidden="true">
        <svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" focusable="false">
          <rect x="20" y="31" width="56" height="49" rx="8" fill="#312642" />
          <rect x="16" y="19" width="64" height="18" rx="6" fill="#413053" />
          <rect x="38" y="49" width="20" height="8" rx="3" />
          <path d="M30 68h36" opacity=".35" />
        </svg>
      </div>
    </section>
  </main>
</template>

<style scoped>
.archive-home {
  min-height: 100vh;
  min-height: 100dvh;
  padding: clamp(1rem, 4vw, 3.5rem);
  background: radial-gradient(ellipse at 85% 0%, #221c2e 0%, #17151c 60%);
  color: #f4f1f8;
}

.archive-home__hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: clamp(1.5rem, 5vw, 4rem);
  max-width: 64rem;
  margin-inline: auto;
  padding: clamp(1.4rem, 4vw, 3.5rem);
  border: 1px solid #c4a2f333;
  border-radius: 1.5rem;
  background: linear-gradient(135deg, #241f30, #2d223c 65%, #362648);
  box-shadow: 0 20px 50px #0003;
}

.archive-home__eyebrow {
  display: inline-block;
  padding: .35rem .8rem;
  border: 1px solid #c4a2f350;
  border-radius: 999px;
  background: #c4a2f314;
  color: #e0cbff;
  font-size: .8rem;
  font-weight: 600;
}

.archive-home h1 {
  margin-block: 1rem .6rem;
  font-size: clamp(1.5rem, 3.2vw, 2.6rem);
  font-weight: 700;
  line-height: 1.45;
}

.archive-home p {
  margin: 0;
  color: #d0c7dc;
  line-height: 1.9;
}

.archive-home__art {
  display: grid;
  place-items: center;
  width: clamp(5rem, 14vw, 10rem);
  aspect-ratio: 1;
  border: 1px solid #c4a2f33d;
  border-radius: 28%;
  background: linear-gradient(155deg, #c4a2f32e, #c4a2f30a);
  color: #e0cbff;
}

.archive-home__art svg {
  display: block;
  width: 64%;
}

@media (max-width: 640px) {
  .archive-home__hero {
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
  }

  .archive-home__art {
    grid-row: 1;
  }
}
</style>
