<template>
  <section class="card notification-inbox">
    <div class="card-header">
      <h1 class="mb-0"><ActionIcon action="notification" />Notifications</h1>
      <button class="btn btn-outline-secondary" :disabled="busy" @click="refresh"><ActionIcon action="refresh" />Refresh inbox</button>
    </div>
    <div class="card-body" :aria-busy="busy">
      <BrowserNotifications />
      <div class="inbox-summary"><h2>Saved messages</h2><p>{{ inbox.unreadCount }} unread notifications</p></div>
      <p v-if="error" role="alert" class="text-danger">{{ error }}</p>
      <p v-if="!busy && !error && !inbox.items.length" class="inbox-empty">No saved notifications yet.</p>
      <article v-for="item in inbox.items" :key="item.id">
        <div class="d-flex align-items-center gap-2"><h2 class="h6 mb-0">{{ item.title }}</h2><span v-if="!item.readAt" class="badge bg-primary">Unread</span></div>
        <p class="my-2" style="white-space: pre-wrap; overflow-wrap: anywhere">{{ item.body }}</p>
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <time class="text-body-secondary" :datetime="item.createdAt">{{ new Date(item.createdAt).toLocaleString() }}</time>
          <span v-if="item.readAt">Read</span>
          <button v-else class="btn btn-outline-primary" :disabled="busy" @click="markRead(item.id)"><ActionIcon action="view" />Mark as read</button>
        </div>
      </article>
      <div class="d-flex justify-content-center align-items-center gap-3 mt-3" aria-label="Notification pagination">
        <button class="btn btn-outline-secondary" :disabled="busy || page === 1" @click="page--">Previous</button>
        <span>Page {{ page }} | {{ inbox.total }} notifications</span>
        <button class="btn btn-outline-secondary" :disabled="busy || page * 20 >= inbox.total" @click="page++">Next</button>
      </div>
    </div>
  </section>
</template>
<script setup lang="ts">
defineOptions({ name: "NotificationInbox" });
import { ref, watch } from "vue";
import { notificationApi, notificationsChanged, type Inbox } from "../notifications";
import ActionIcon from "../components/ActionIcon.vue";
import BrowserNotifications from "../components/BrowserNotifications.vue";
const page = ref(1), busy = ref(false), error = ref("");
const inbox = ref<Inbox>({ items: [], total: 0, unreadCount: 0 });
async function refresh() {
  busy.value = true;
  try {
    inbox.value = (await notificationApi.get<Inbox>(`inbox?page=${page.value}`)).data;
    error.value = "";
    notificationsChanged();
  } catch {
    error.value = "Unable to load notifications. Please try again.";
  } finally {
    busy.value = false;
  }
}
async function markRead(id: string) {
  busy.value = true;
  try {
    await notificationApi.put(`inbox/${id}/read`);
    await refresh();
  } catch {
    error.value = "Unable to mark notification as read. Please try again.";
  } finally {
    busy.value = false;
  }
}
watch(page, refresh, { immediate: true });
</script>
