import { createApp } from 'vue'
import Antd from 'antdv-next'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'

createApp(App).use(createPinia()).use(Antd).mount('#app')
