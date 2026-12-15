import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './main.css'

try {
  document.documentElement.dataset.theme = localStorage.getItem('display-theme') === 'light' ? 'light' : 'dark'
} catch {
  document.documentElement.dataset.theme = 'dark'
}

try {
  const color = localStorage.getItem('display-color')
  if (['blue', 'green', 'violet', 'amber'].includes(color)) document.documentElement.dataset.color = color
  else if (/^#[0-9a-f]{6}$/i.test(color || '')) {
    document.documentElement.dataset.color = 'custom'
    document.documentElement.style.setProperty('--system-color', color)
  }
} catch {}

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')
