<template>
  <section class="role-permissions" aria-label="Role permissions">
    <div class="permission-actions">
      <h2 class="h5 mb-0 me-auto">Permissions</h2>
      <button type="button" class="btn btn-outline-secondary" :disabled="busy || dirty" @click="load">
        <ActionIcon :action="grants ? 'refresh' : 'roles'" />{{ grants ? "Reload permissions" : "Manage permissions" }}
      </button>
    </div>
    <template v-if="grants">
      <div class="permission-tools">
        <input v-model="query" type="search" class="form-control" aria-label="Filter permissions" placeholder="Find a group or permission" />
      </div>
      <p v-if="!groups.length">No matching permissions.</p>
      <div class="permission-grid">
        <fieldset v-for="group in groups" :key="group.name" :disabled="busy">
          <legend>{{ group.name }}<span class="permission-count" aria-hidden="true">{{ group.permissions.filter(item => selected.has(item.key)).length }} / {{ group.permissions.length }}</span></legend>
          <label class="fw-semibold">
            <input type="checkbox" :checked="group.visible.every(item => selected.has(item.key))" @change="toggle(group.visible, $event)" />
            {{ group.visible.length === group.permissions.length ? "Select all" : "Select matches" }}
          </label>
          <label v-for="item in group.visible" :key="item.key">
            <input v-model="selected" type="checkbox" :value="item.key" @change="message = ''" /> {{ item.label }}
          </label>
        </fieldset>
      </div>
      <div class="permission-actions permission-footer">
        <span class="permission-count">{{ selected.size }} selected</span>
        <span class="me-auto">{{ dirty ? "Unsaved changes" : "No pending changes" }}</span>
        <button v-if="dirty" type="button" class="btn btn-outline-secondary" :disabled="busy" @click="discard">
          <ActionIcon action="cancel" />Discard changes
        </button>
        <button type="button" class="btn btn-primary" :disabled="busy || !dirty" @click="save">
          <ActionIcon action="save" />Save permissions
        </button>
      </div>
    </template>
    <p class="mb-0 mt-2" role="status">{{ busy ? "Please wait..." : message }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import rolesApi from "./axios";

type Group = { name: string; permissions: { key: string; label: string }[] };
type Grants = { groups: Group[]; permissions: string[] };
const props = defineProps<{ roleId: string }>();
const grants = ref<Grants>();
const selected = ref(new Set<string>());
const message = ref("");
const busy = ref(false);
const dirty = computed(() => grants.value && (grants.value.permissions.length !== selected.value.size ||
  grants.value.permissions.some(key => !selected.value.has(key))));

const query = ref("");
const groups = computed(() => {
  const search = query.value.trim().toLowerCase();
  return (grants.value?.groups ?? []).map(group => ({
    ...group,
    visible: group.permissions.filter(item => (group.name + " " + item.label).toLowerCase().includes(search)),
  })).filter(group => group.visible.length > 0);
});

function discard() {
  selected.value = new Set(grants.value?.permissions);
  message.value = "";
}

function toggle(items: Group["permissions"], event: Event) {
  for (const item of items) {
    if ((event.target as HTMLInputElement).checked) {
      selected.value.add(item.key);
    } else {
      selected.value.delete(item.key);
    }
  }
  message.value = "";
}

async function load() {
  busy.value = true;
  try {
    const { data } = await rolesApi.get<Grants>(`${props.roleId}/permissions`);
    grants.value = data;
    selected.value = new Set(data.permissions);
    message.value = "";
  } catch {
    message.value = "Unable to load permissions. Check your access and try again.";
  } finally {
    busy.value = false;
  }
}

async function save() {
  if (!grants.value) {
    return;
  }
  busy.value = true;
  const permissions = Array.from(selected.value);
  try {
    await rolesApi.put(`${props.roleId}/permissions`, { permissions, expectedPermissions: grants.value.permissions });
    grants.value.permissions = permissions;
    message.value = "Permissions saved.";
  } catch {
    message.value = "Unable to save permissions. Reload permissions and try again.";
  } finally {
    busy.value = false;
  }
}
</script>

<style scoped>
.role-permissions {
  --line: var(--ui-border, var(--bs-border-color, #dce3ed));
  --accent: var(--bs-primary, #2456d6);
  --tint: color-mix(in srgb, var(--accent) 9%, transparent);
  border-top: 1px solid var(--line);
  margin-top: 1.5rem;
  padding-top: 1.25rem;
}
.role-permissions h2 { font-weight: 650; }
.permission-actions, .permission-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .75rem;
}
.permission-actions .btn { display: inline-flex; gap: .4rem; align-items: center; justify-content: center; }
.permission-tools { margin: 1rem 0; }
.permission-tools input { flex: 1 1 15rem; max-width: 32rem; min-width: 0; }
.permission-count {
  background: var(--tint);
  padding: .25rem .65rem;
  border-radius: 2rem;
  font-size: .85rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.permission-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 21rem), 1fr));
  align-items: start;
  gap: 1rem;
}
.permission-grid fieldset {
  min-width: 0;
  margin: 0;
  border: 1px solid var(--line);
  border-radius: .8rem;
  padding: 0 .6rem .6rem;
}
.permission-grid legend {
  float: left;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: .5rem;
  font-size: 1rem;
  font-weight: 650;
  margin: 0;
  padding: .9rem .5rem;
  border-bottom: 1px solid var(--line);
}
.permission-grid label {
  display: flex;
  clear: both;
  align-items: center;
  gap: .7rem;
  min-height: 2.75rem;
  padding: .4rem .5rem;
  margin: 0;
  border-radius: .5rem;
  font-size: .93rem;
  cursor: pointer;
}
.permission-grid label:has(:checked) { background: var(--tint); font-weight: 600; }
.permission-grid label:hover { background: color-mix(in srgb, var(--accent) 14%, transparent); }
.permission-grid input[type=checkbox] {
  flex: none;
  width: 1.15rem;
  height: 1.15rem;
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;
}
.permission-grid label:focus-within { outline: 2px solid var(--accent); }
.permission-grid label.fw-semibold { font-size: .85rem; margin: .3rem 0; }
.permission-footer { margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--line); }
.role-permissions [role=status]:empty { display: none; }
.role-permissions [role=status] { padding: .75rem; border-radius: .5rem; background: var(--tint); }
@media (max-width: 575px) {
  .permission-actions .btn, .permission-tools input { width: 100%; flex: 1 1 100%; }
  .permission-actions .btn { min-height: 44px; }
}
</style>
