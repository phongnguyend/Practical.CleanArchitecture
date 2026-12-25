<template>
  <div class="notification-playground">
    <div>
      <h1>{{ name }}</h1><p>{{ inApp ? "Create an unread notification in your own inbox." : channel === "webpush" ? "Queue a notification for your own subscribed browsers." : forSelf ? "Queue a notification for your own registered devices." : "Queue a message for delivery by the existing " + name + " worker." }}</p>
      <div v-if="info && !inApp" role="status" class="alert alert-info">Provider: <strong>{{ info.provider }}</strong>. <template v-if="forSelf">{{ channel === "webpush" ? "Browser subscriptions" : "Registered devices" }}: {{ info.deviceCount }}. </template>{{ info.provider === 'Fake' ? 'Delivery is simulated; no message is sent.' : 'Queued messages may be delivered to the specified recipient.' }}</div>
      <p v-if="error" role="alert" class="alert alert-danger">{{ error }}</p><p v-if="success" role="status" class="alert alert-success">{{ success }}</p>
      <form novalidate @submit.prevent="queue" class="d-grid gap-3">
        <div v-if="email"><label for="message-from" class="form-label">From</label><input id="message-from" type="email" class="form-control" maxlength="254" v-model="from" :disabled="busy" required /></div>
        <div v-if="!forSelf"><label for="message-recipient" class="form-label">{{ email ? 'To' : 'Phone number' }}</label><input id="message-recipient" :type="email ? 'email' : 'tel'" class="form-control" :maxlength="email ? 254 : 16" v-model="recipient" :disabled="busy" required /><small v-if="!email">International format, for example +15551234567.</small></div>
        <div v-if="email || forSelf"><label for="message-subject" class="form-label">{{ forSelf ? 'Title' : 'Subject' }}</label><input id="message-subject" class="form-control" :maxlength="forSelf ? 100 : 200" v-model="subject" :disabled="busy" required /></div>
        <div><label for="message-body" class="form-label">Message</label><textarea id="message-body" class="form-control" rows="4" :maxlength="forSelf ? 500 : email ? 10000 : 1600" v-model="body" :disabled="busy" required></textarea><small>{{ body.length }}/{{ forSelf ? 500 : email ? 10000 : 1600 }} characters</small></div>
        <p v-if="forSelf && !inApp">Push notifications open the Notifications page.</p>
        <div class="d-flex flex-wrap gap-2"><button type="submit" class="btn btn-primary" :disabled="busy || !info"><ActionIcon action="notification" />{{ inApp ? 'Create notification' : busy ? 'Queueing...' : 'Queue message' }}</button><button type="button" class="btn btn-outline-secondary" :disabled="busy" @click="refresh"><ActionIcon action="refresh" />{{ inApp ? 'Refresh messages' : 'Refresh queue' }}</button></div>
      </form>
    </div>
    <div class="notification-history">
      <h2>Recent messages</h2><p v-if="info?.items.length === 0">{{ inApp ? 'No notifications yet.' : 'No queued messages yet.' }}</p>
      <div class="d-grid gap-3">
        <template v-for="group in days" :key="group.day">
          <h3 class="message-date">
            <strong>{{ group.label }}</strong>
            <span class="message-day">{{ group.day }}</span>
            <span class="message-count" :aria-label="group.messages.length + ' messages on this page'">{{ group.messages.length }}</span>
          </h3>
          <article v-for="item in group.messages" :key="item.id" :class="{ 'is-unread': inApp && item.status === 'Unread' }"><h3 class="h5">{{ item.title }}</h3><p v-if="!forSelf">To: {{ item.recipient }}</p><p style="white-space:pre-wrap;overflow-wrap:anywhere">{{ item.body }}</p><p class="mb-0"><template v-if="inApp">{{ item.status }}</template><template v-else-if="forSelf">Pending: {{ item.pending }} / Completed: {{ item.completed }} / Failed: {{ item.failed }}</template><template v-else>{{ item.status }} / Attempts: {{ item.attempts }}</template> / {{ item.localTime }}</p></article>
        </template>
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import { messagesByDate } from '../../messagesByDate'
import { computed, ref, watch } from 'vue'
import axios from 'axios'
import env from '../../../environments'
import addAuthInterceptors from '../../auth/authInterceptors'
import ActionIcon from '../../components/ActionIcon.vue'
const props = defineProps<{ channel: string }>()
const inApp = computed(() => props.channel === 'inapp')
const forSelf = computed(() => inApp.value || props.channel === 'mobilepush' || props.channel === 'webpush')
const path = computed(() => props.channel === 'mobilepush' ? 'playground' : 'playgrounds/' + props.channel)
const name = computed(() => inApp.value ? 'In-App' : props.channel === 'webpush' ? 'Web Push' : forSelf.value ? 'Mobile Push' : email.value ? 'Email' : 'SMS')
const email = computed(() => props.channel === 'email')
const client = axios.create({ baseURL: env.ResourceServer.Endpoint + 'notifications/' })
addAuthInterceptors(client)
type Item = { pending?: number; completed?: number; failed?: number; id: string; title: string; body: string; recipient: string; createdAt: string; status: string; attempts: number }
const from = ref(''), recipient = ref(''), subject = ref(''), body = ref(''), error = ref(''), success = ref(''), busy = ref(false)
const info = ref<{ provider: string; deviceCount?: number; items: Item[] }>()
const days = computed(() => messagesByDate(info.value?.items))
async function refresh() {
  try {
    info.value = (await client.get(path.value)).data
    error.value = ''
  } catch {
    error.value = 'Unable to load messages. Please try again.'
  }
}
watch(() => props.channel, () => {
  from.value = recipient.value = subject.value = body.value = success.value = ''
  void refresh()
}, { immediate: true })
async function queue() {
  if (busy.value) {
    return
  }
  success.value = ''
  if ((!forSelf.value && !recipient.value.trim()) || !body.value.trim() || ((email.value || forSelf.value) && !subject.value.trim()) || (email.value && !from.value.trim())) {
    error.value = forSelf.value ? 'Title and message are required.' : 'Complete all required fields.'
    return
  }
  const pattern = /^[^\s@;]+@[^\s@;]+\.[^\s@;]+$/
  if (!forSelf.value && (email.value ? !pattern.test(from.value.trim()) || !pattern.test(recipient.value.trim()) : !/^\+[1-9][0-9]{7,14}$/.test(recipient.value.trim()))) {
    error.value = email.value ? 'Enter valid From and To email addresses.' : 'Enter a phone number in international format, for example +15551234567.'
    return
  }
  busy.value = true
  error.value = ''
  try {
    const result = await client.post(path.value, forSelf.value ? { title: subject.value.trim(), body: body.value.trim() } : { from: from.value.trim(), recipient: recipient.value.trim(), subject: subject.value.trim(), body: body.value.trim() })
    window.dispatchEvent(new Event("notifications-changed"))
    success.value = inApp.value ? 'Notification created.' : `Message queued. ID: ${result.data.id}`
    await refresh()
  } catch {
    error.value = 'Unable to save the message. Check the fields and try again.'
  } finally {
    busy.value = false
  }
}
</script>
