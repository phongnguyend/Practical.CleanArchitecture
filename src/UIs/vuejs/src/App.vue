<template>
  <div id="app">
    <div class="container ui-shell">
      <a class="skip-link" href="#main-content">Skip to content</a>
      <app-nav :can-open="canOpen" />
      <p v-if="failed" role="alert">Unable to load permissions. Please reload to try again.</p>
      <main id="main-content" tabindex="-1">
        <router-view v-if="!signedIn || canOpen(route.path)" />
        <p v-else-if="!failed" role="status">{{ grants ? 'You do not have permission to view this section.' : 'Checking permissions...' }}</p>
      </main>
      <app-notification />
    </div>
  </div>
</template>

<script setup lang="ts">
import { deviceRegistration } from './deviceRegistration'
import AppNav from './views/Nav.vue'
import AppNotification from './components/Notification.vue'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { PermissionKeys, type PermissionKey } from './permissionKeys'
import store from './store'
import api from './views/roles/axios'
import env from '../environments'

const route = useRoute()
const signedIn = computed(() => store.state.authService.isAuthenticated())
const grants = ref<Set<string> | null>(null)
const failed = ref(false)
const sections: Record<string, PermissionKey> = {
  'products/detail': PermissionKeys.GetProduct,
  'users/detail': PermissionKeys.GetUser,
  'roles/detail': PermissionKeys.GetRole,
  'products/add': PermissionKeys.AddProduct,
  'products/edit': PermissionKeys.UpdateProduct,
  'users/add': PermissionKeys.AddUser,
  'users/edit': PermissionKeys.UpdateUser,
  'files/upload': PermissionKeys.UploadFile,
  'files/edit': PermissionKeys.UpdateFile,
  configurationgroups: PermissionKeys.GetConfigurationEntries,
  files: PermissionKeys.GetFiles,
  users: PermissionKeys.GetUsers,
  roles: PermissionKeys.GetRoles,
  products: PermissionKeys.GetProducts,
  auditlogs: PermissionKeys.GetAuditLogs,
}
function requiredPermission(path: string) {
  const [, section = '', action] = path.toLowerCase().split('/')
  if (action) {
    return sections[section + '/' + action] ?? sections[section + '/detail'] ?? sections[section]
  }
  return sections[section]
}

function canOpen(path: string) {
  const permission = requiredPermission(path)
  return !permission || !!grants.value?.has(permission)
}
watch(signedIn, async (enabled, _, cleanup) => {
  grants.value = null
  failed.value = false
  if (!enabled) {
    return
  }
  const controller = new AbortController()
  cleanup(() => controller.abort())
  const device = deviceRegistration('Vue')
  if (device) {
    void api.post('me/devices', device, {
      baseURL: env.ResourceServer.Endpoint,
      signal: controller.signal,
    }).catch(() => console.warn('Device registration unavailable.'))
  }
  try {
    const { data } = await api.get<{ key: string }[]>('me/permissions', {
      baseURL: env.ResourceServer.Endpoint,
      signal: controller.signal,
    })
    grants.value = new Set(data.map(item => item.key))
  } catch {
    failed.value = !controller.signal.aborted
  }
}, { immediate: true })
</script>

<style lang="css">
div.card-header {
  font-size: large;
}

.card-header > svg,
.modal-title > svg {
  transform: translateY(-2px);
}

div.card {
  margin-top: 10px;
}

.table {
  margin-top: 10px;
}

html[data-bs-theme="dark"] .file-picker {
  border-color: var(--bs-border-color);
  background: var(--bs-tertiary-bg);
  color: var(--bs-body-color);
}
html[data-bs-theme="dark"] .file-picker:hover,
html[data-bs-theme="dark"] .file-picker:focus-within {
  border-color: var(--bs-primary);
  background: var(--bs-secondary-bg);
}
html[data-bs-theme="dark"] .file-picker-icon {
  background: var(--bs-primary-bg-subtle);
  color: var(--bs-primary-text-emphasis);
}
html[data-bs-theme="dark"] .file-picker-hint { color: var(--bs-secondary-color); }
html[data-bs-theme="dark"] .file-picker-button {
  border-color: var(--bs-border-color);
  background: var(--bs-body-bg);
  color: var(--bs-primary-text-emphasis);
}
</style>

<style src="./workspace.css"></style>
