import { createApp } from 'vue'
import Antd from 'antdv-next'
import { createPinia } from 'pinia'
import { subtleScrollbar } from './directives/subtleScrollbar'
import './style.css'
import App from './App.vue'

const app = createApp(App)

app.use(createPinia()).use(Antd)
app.directive('subtle-scrollbar', subtleScrollbar)
app.mount('#app')
