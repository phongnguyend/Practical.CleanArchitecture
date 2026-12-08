<template>
  <section aria-label="Browser notifications" class="border-bottom pb-3 mb-3">
    <h2 class="h5">Browser notifications</h2><p role="status">{{ status }}</p>
    <div class="d-flex flex-wrap gap-2">
      <button type="button" class="btn btn-primary" :disabled="busy || !key" @click="change(true)"><ActionIcon action="notification" />Enable notifications</button>
      <button type="button" class="btn btn-outline-danger" :disabled="busy" @click="change(false)"><ActionIcon action="delete" />Disable notifications</button>
    </div>
  </section>
</template>
<script setup lang="ts">
import axios from 'axios'
import { onMounted, ref } from 'vue'
import { notificationApi } from '../notifications'
import * as browser from '../web-push'
import ActionIcon from './ActionIcon.vue'

const status = ref('Loading browser notification settings...'), key = ref(''), busy = ref(false)
async function load() {
  try {
    const { data } = await notificationApi.get<{ enabled: boolean; publicKey: string }>('webpush/status')
    key.value = data.enabled && browser.supported() && Notification.permission !== 'denied' ? data.publicKey : ''
    status.value = data.enabled ? await browser.prepare() : 'Browser push delivery is disabled. Configure the VAPID provider to enable it.'
  } catch (error) {
    key.value = ''
    status.value = browserError(error, 'Unable to load browser notification settings.')
  }
}
function browserError(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    return `${fallback} The API request failed${error.response ? ` (HTTP ${error.response.status})` : ''}.`
  }
  return error instanceof Error ? `${fallback} ${error.message}` : fallback
}
async function change(enable: boolean) {
  busy.value = true
  try {
    if (enable) {
      const subscription = await browser.subscribe(key.value)
      try {
        const { data } = await notificationApi.post<{ id: string }>('webpush/subscriptions', subscription)
        browser.saveRegistration(data.id)
      } catch (error) {
        await browser.stopBrowserPush()
        throw error
      }
    } else {
      const id = await browser.stopBrowserPush()
      if (id) {
        await notificationApi.delete(`webpush/subscriptions/${id}`)
      }
    }
    await load()
  } catch (error) {
    status.value = browserError(error, 'Could not update browser notifications.')
  } finally {
    busy.value = false
  }
}
onMounted(load)
</script>
