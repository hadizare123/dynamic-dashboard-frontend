<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { login } from '../api/authApi'
const route = useRoute(), router = useRouter()
const username = ref(''), password = ref(''), visible = ref(false), busy = ref(false), error = ref('')
async function submit() {
  if (busy.value) return
  error.value = ''
  busy.value = true
  try {
    const response = await login(username.value.trim(), password.value)
    if (!response.ok) {
      const body = await response.json().catch(() => ({}))
      throw new Error(typeof body.detail === 'string' ? body.detail : 'ورود انجام نشد؛ اطلاعات را بررسی کنید.')
    }
    password.value = ''
    const next = route.query.next
    await router.replace(typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login') ? next : '/main')
  } catch (exception) {
    error.value = exception instanceof TypeError ? 'ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید.' : exception.message
  } finally { busy.value = false }
}
</script>

<template>
  <main class="login-page" dir="rtl">
    <form class="login-card" @submit.prevent="submit">
      <div class="brand-mark" aria-hidden="true">▦</div>
      <h1>ورود به سامانه داشبورد</h1>
      <p class="intro">برای دسترسی به داشبوردها، وارد حساب خود شوید.</p>
      <fieldset :disabled="busy">
        <label for="username">نام کاربری</label>
        <input id="username" v-model="username" name="username" autocomplete="username" autocapitalize="none"
          :spellcheck="false" required maxlength="100" autofocus dir="auto" placeholder="نام کاربری خود را وارد کنید" />
        <label for="password">رمز عبور</label>
        <div class="password-field">
          <input id="password" v-model="password" name="password" :type="visible ? 'text' : 'password'"
            autocomplete="current-password" required maxlength="256" dir="auto" placeholder="رمز عبور" />
          <button type="button" :aria-pressed="visible" @click="visible = !visible">{{ visible ? 'پنهان' : 'نمایش' }}</button>
        </div>
        <p v-if="error" class="login-error" role="alert">{{ error }}</p>
        <button type="submit" class="login-submit">{{ busy ? 'در حال ورود…' : 'ورود به سامانه' }}</button>
      </fieldset>
    </form>
  </main>
</template>

<style scoped>
.login-page { min-height:100vh; display:grid; place-items:center; padding:24px; background:radial-gradient(ellipse at top,#313052,#17151c 65%) }
.login-card { width:100%; max-width:440px; padding:36px; background:#23202ddf; border:1px solid #ffffff18; border-radius:24px; box-shadow:0 24px 80px #0004 }
.brand-mark { display:grid; place-items:center; width:48px; height:48px; border-radius:14px; background:#3b82f626; color:#93c5fd; font-size:30px; margin-bottom:20px }
h1 { font-size:22px; font-weight:bold } .intro { color:#a7a2b5; font-size:13px; margin:10px 0 28px; line-height:1.8 }
fieldset { display:flex; flex-direction:column; gap:10px } label { font-size:13px; margin-top:8px }
input { width:100%; min-width:0; padding:12px; background:#17151c; border:1px solid #514b62; border-radius:10px; color:white }
input:focus { outline:2px solid #60a5fa; outline-offset:2px }
.password-field { display:flex; gap:8px } .password-field button { padding:0 8px; color:#93c5fd; font-size:12px }
.login-submit { margin-top:16px; background:#2563eb; border-radius:10px; padding:12px; font-weight:bold }
.login-submit:hover { background:#1d4ed8 } fieldset:disabled { opacity:.7 }
.login-error { color:#fda4af; font-size:13px; line-height:1.8 }
</style>
