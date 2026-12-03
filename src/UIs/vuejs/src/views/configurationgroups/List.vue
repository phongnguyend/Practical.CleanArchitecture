<template>
  <div v-if="!groupId" class="card">
    <div class="card-header">
      <span><ActionIcon action="settings" />Configuration groups</span>
      <div class="d-flex gap-2">
        <button
          type="button"
          class="btn btn-outline-secondary"
          @click="loadGroups()"
        >
          <ActionIcon action="refresh" />Refresh</button
        ><button
          type="button"
          class="btn btn-primary"
          @click="openGroup(false)"
        >
          <ActionIcon action="add" />Add group
        </button>
      </div>
    </div>
    <div class="card-body">
      <label for="group-search" class="form-label">Search groups</label
      ><input
        id="group-search"
        class="form-control mb-3"
        v-model="groupSearch"
      />
      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="group in groups.filter((value) =>
                value.name.toLowerCase().includes(groupSearch.toLowerCase()),
              )"
              :key="group.id"
            >
              <td>{{ group.name }}</td>
              <td>
                <div
                  style="display: inline-flex; flex-wrap: nowrap; gap: 0.5rem"
                >
                  <button
                    type="button"
                    class="btn btn-outline-primary"
                    @click="groupId = group.id"
                  >
                    <ActionIcon action="view" />View entries</button
                  ><button
                    type="button"
                    class="btn btn-primary"
                    @click="openGroup(true, group.id)"
                  >
                    <ActionIcon action="edit" />Edit</button
                  ><button
                    type="button"
                    class="btn btn-danger"
                    @click="confirmDeleteGroup(group)"
                  >
                    <ActionIcon action="delete" />Delete
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="!groups.length">
          No configuration groups. Add a group to get started.
        </p>
      </div>
    </div>
  </div>
  <div v-else class="d-flex gap-3 align-items-center mb-3">
    <button
      type="button"
      class="btn btn-outline-secondary"
      @click="groupId = ''"
    >
      <ActionIcon action="back" />Back to groups
    </button>
  </div>
  <AppModal
    v-model="groupModal"
    :title="editingGroupId ? 'Rename group' : 'Add group'"
    ><form id="group-form" @submit.prevent="saveGroup">
      <label for="group-name" class="form-label">Group name</label
      ><input
        id="group-name"
        class="form-control"
        required
        maxlength="200"
        v-model="groupName"
        :disabled="groupBusy"
      />
      <div role="alert" class="text-danger">{{ groupError }}</div>
    </form>
    <template #footer
      ><button
        type="button"
        class="btn btn-secondary"
        :disabled="groupBusy"
        @click="groupModal = false"
      >
        Cancel</button
      ><button
        type="submit"
        form="group-form"
        class="btn btn-primary"
        :disabled="groupBusy"
      >
        <ActionIcon action="save" />Save group
      </button></template
    ></AppModal
  >
  <AppModal v-model="removingGroup" title="Delete group"
    >Delete {{ groupName }}? Only empty groups can be deleted.
    <div role="alert" class="text-danger">{{ groupError }}</div>
    <template #footer
      ><button
        type="button"
        class="btn btn-secondary"
        :disabled="groupBusy"
        @click="removingGroup = false"
      >
        Cancel</button
      ><button
        type="button"
        class="btn btn-danger"
        :disabled="groupBusy"
        @click="deleteGroup"
      >
        <ActionIcon action="delete" />Delete group
      </button></template
    ></AppModal
  >
  <div v-if="groupId" class="card">
    <div class="card-header">
      <ActionIcon action="settings" />Configuration Entries ({{
        groups.find((group) => group.id === groupId)?.name
      }})
      <div style="float: right">
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="!groupId"
          @click="exportAsExcel()"
        >
          <ActionIcon action="export" />Export as Excel
        </button>

        <button
          class="btn btn-primary"
          :disabled="!groupId"
          @click="openImportExcelModal()"
        >
          <ActionIcon action="import" />Import Excel
        </button>
        <button
          class="btn btn-primary"
          :disabled="!groupId"
          @click="addEntry()"
        >
          <ActionIcon action="add" />Add
        </button>
      </div>
    </div>
    <div class="card-body">
      <div class="table-responsive" :style="{ width: '100%' }">
        <table
          class="table"
          v-if="configurationEntries && configurationEntries.length"
        >
          <thead>
            <tr>
              <th>Key</th>
              <th>Value</th>
              <th>Description</th>
              <th>Updated Time</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="entry in configurationEntries.filter(
                (item) => item.groupId === groupId,
              )"
              :key="entry.id"
            >
              <td>{{ entry.key }}</td>
              <td>{{ entry.isSensitive ? "******" : entry.value }}</td>
              <td>{{ entry.description }}</td>
              <td>{{ formatedDateTime(entry.updatedDateTime || "") }}</td>
              <td>
                <button class="btn btn-primary" @click="updateEntry(entry)">
                  <ActionIcon action="edit" />Edit
                </button>
                &nbsp;
                <button
                  type="button"
                  class="btn btn-primary btn-danger"
                  @click="deleteEntry(entry)"
                >
                  <ActionIcon action="delete" />Delete
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <div v-if="errorMessage" class="alert alert-danger">
      Error: {{ errorMessage }}
    </div>
    <AppModal v-model="modalDelete" title="Delete Entry" @ok="deleteConfirmed">
      <template #header><ActionIcon action="delete" />Delete Entry</template>
      <p class="my-4">
        Are you sure you want to delete:
        <strong>{{ selectedEntry.key }}</strong>
      </p>
      <template #footer="{ ok, cancel }">
        <button class="btn btn-secondary" @click="cancel()">
          <ActionIcon action="cancel" />No
        </button>
        <button class="btn btn-primary" @click="ok()">
          <ActionIcon action="confirm" />Yes
        </button>
      </template>
    </AppModal>
    <AppModal v-model="modalAddUpdate" size="lg" v-bind:title="title">
      <template #header
        ><ActionIcon :action="title === 'Add' ? 'add' : 'edit'" />{{
          title
        }}</template
      >
      <form id="settings-list-modal-form-1" @submit.prevent="confirmAddUpdate">
        <div class="mb-3 row">
          <label for="key" class="col-sm-3 col-form-label">Key</label>
          <div class="col-sm-9">
            <input
              id="key"
              name="key"
              class="form-control"
              v-model="selectedEntry.key"
              @input="v$.selectedEntry.key.$touch()"
              :class="{
                'is-invalid': isSubmitted && v$.selectedEntry.key.$invalid,
              }"
            />
            <span class="invalid-feedback"> Enter a key </span>
          </div>
        </div>
        <div class="mb-3 row">
          <label for="value" class="col-sm-3 col-form-label">Value</label>
          <div class="col-sm-9">
            <input
              id="value"
              name="value"
              class="form-control"
              v-model="selectedEntry.value"
              @input="v$.selectedEntry.value.$touch()"
              :class="{
                'is-invalid': isSubmitted && v$.selectedEntry.value.$invalid,
              }"
            />
            <span class="invalid-feedback"> Enter a value </span>
          </div>
        </div>
        <div class="mb-3 row">
          <label for="description" class="col-sm-3 col-form-label"
            >Description</label
          >
          <div class="col-sm-9">
            <input
              id="description"
              name="description"
              class="form-control"
              v-model="selectedEntry.description"
            />
            <span class="invalid-feedback"> Enter a description </span>
          </div>
        </div>
        <div class="mb-3 row">
          <label for="sensitive" class="col-sm-3 col-form-label"
            >Sensitive</label
          >
          <div class="col-sm-9">
            <input
              type="checkbox"
              id="sensitive"
              name="sensitive"
              v-model="selectedEntry.isSensitive"
            />
          </div>
        </div>
      </form>
      <template #footer="{ cancel }">
        <button type="button" class="btn btn-secondary" @click="cancel">
          Cancel
        </button>
        <button
          type="submit"
          form="settings-list-modal-form-1"
          class="btn btn-primary"
        >
          <ActionIcon action="save" />Save
        </button>
      </template>
    </AppModal>
    <AppModal v-model="modalImportExcel" title="Import Excel">
      <template #header><ActionIcon action="import" />Import Excel</template>
      <form
        id="settings-list-modal-form-2"
        @submit.prevent="confirmImportExcelFile"
      >
        <div class="mb-3 row">
          <div class="col-sm-12">
            <FilePicker
              id="importingFile"
              name="importingFile"
              label="Excel file"
              hint="Excel files (.xlsx)"
              :file="importingFile"
              :invalid="isImportExcelFormSubmitted && !importingFile"
              @change="handleFileInput"
              accept=".xlsx"
            />
          </div>
        </div>
      </form>
      <template #footer="{ cancel }">
        <button type="button" class="btn btn-secondary" @click="cancel">
          Cancel
        </button>
        <button
          type="submit"
          form="settings-list-modal-form-2"
          class="btn btn-primary"
        >
          <ActionIcon action="import" />Import
        </button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { isAxiosError } from "axios";
defineOptions({ name: "AppConfigurationgroupsList" });
import AppModal from "../../components/Modal/Modal.vue";
import FilePicker from "../../components/FilePicker.vue";
import { ref, computed, onMounted, watch } from "vue";
import useVuelidate from "@vuelidate/core";
import { required } from "@vuelidate/validators";
import axios from "./axios";
import type { IConfigurationEntry } from "./ConfigurationEntry";

const groups = ref<{ id: string; name: string }[]>([]);
const groupId = ref("");
const groupName = ref("");
const groupSearch = ref("");
const editingGroupId = ref("");
const groupModal = ref(false);
const removingGroup = ref(false);
const groupError = ref("");
const groupBusy = ref(false);
const loadGroups = async (selected = groupId.value) => {
  const { data } = await axios.get("");
  groups.value = data;
  groupId.value = groups.value.some((group) => group.id === selected)
    ? selected
    : "";
};
const openGroup = (rename: boolean, target = groupId.value) => {
  editingGroupId.value = rename ? target : "";
  groupName.value = rename
    ? (groups.value.find((group) => group.id === target)?.name ?? "")
    : "";
  groupError.value = "";
  groupModal.value = true;
};
const saveGroup = async () => {
  if (!groupName.value.trim()) {
    groupError.value = "Group name is required.";
    return;
  }
  groupBusy.value = true;
  try {
    const body = { name: groupName.value.trim() };
    await (editingGroupId.value
      ? await axios.put(editingGroupId.value, body)
      : await axios.post("", body));
    await loadGroups();
    groupModal.value = false;
  } catch (error) {
    groupError.value =
      (isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message
        : undefined) ?? "Could not save group.";
  } finally {
    groupBusy.value = false;
  }
};
const confirmDeleteGroup = (group: { id: string; name: string }) => {
  editingGroupId.value = group.id;
  groupName.value = group.name;
  groupError.value = "";
  removingGroup.value = true;
};
const deleteGroup = async () => {
  groupBusy.value = true;
  try {
    await axios.delete(editingGroupId.value);
    await loadGroups("");
    removingGroup.value = false;
  } catch (error) {
    groupError.value =
      (isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message
        : undefined) ?? "Could not delete group.";
  } finally {
    groupBusy.value = false;
  }
};

const configurationEntries = ref<IConfigurationEntry[]>([]);
const selectedEntry = ref<IConfigurationEntry>({} as IConfigurationEntry);
const isSubmitted = ref(false);
const isImportExcelFormSubmitted = ref(false);
const importingFile = ref<File | null>(null);
const errorMessage = ref("");
const modalDelete = ref(false);
const modalAddUpdate = ref(false);
const modalImportExcel = ref(false);

const rules = {
  selectedEntry: {
    key: {
      required,
    },
    value: {
      required,
    },
  },
};

const v$ = useVuelidate(rules, { selectedEntry });

const title = computed(() => {
  return selectedEntry.value.id == "00000000-0000-0000-0000-000000000000"
    ? "Add"
    : "Update";
});

const loadConfigurationEntries = () => {
  if (!groupId.value) {
    configurationEntries.value = [];
    return;
  }
  axios.get(`${groupId.value}/entries`).then((rs) => {
    configurationEntries.value = rs.data;
  });
};

const deleteEntry = (entry: IConfigurationEntry) => {
  selectedEntry.value = entry;
  modalDelete.value = true;
};

const deleteConfirmed = () => {
  axios
    .delete(`${groupId.value}/entries/${selectedEntry.value.id}`)
    .then(() => {
      loadConfigurationEntries();
    });
};

const addEntry = () => {
  selectedEntry.value = {
    id: "00000000-0000-0000-0000-000000000000",
    groupId: groupId.value,
    key: "",
    value: "",
    description: "",
    isSensitive: false,
    createdDateTime: new Date(),
  };
  isSubmitted.value = false;
  modalAddUpdate.value = true;
};

const updateEntry = (entry: IConfigurationEntry) => {
  selectedEntry.value = {
    id: entry.id,
    groupId: entry.groupId,
    key: entry.key,
    value: entry.isSensitive ? "" : entry.value,
    description: entry.description,
    isSensitive: entry.isSensitive,
    createdDateTime: new Date(),
  };
  isSubmitted.value = false;
  modalAddUpdate.value = true;
};

const confirmAddUpdate = () => {
  isSubmitted.value = true;
  if (v$.value.selectedEntry.$invalid) {
    return;
  }

  const promise =
    selectedEntry.value.id != "00000000-0000-0000-0000-000000000000"
      ? axios.put(
          `${groupId.value}/entries/${selectedEntry.value.id}`,
          selectedEntry.value,
        )
      : axios.post(`${groupId.value}/entries`, selectedEntry.value);

  promise.then(() => {
    isSubmitted.value = false;
    modalAddUpdate.value = false;
    loadConfigurationEntries();
  });
};

const exportAsExcel = async () => {
  const rs = await axios.get(`${groupId.value}/entries/ExportAsExcel`, {
    responseType: "blob",
  });
  const url = window.URL.createObjectURL(rs.data);
  const element = document.createElement("a");
  element.href = url;
  element.download = "Settings.xlsx";
  document.body.appendChild(element);
  element.click();
};

const openImportExcelModal = () => {
  isImportExcelFormSubmitted.value = false;
  importingFile.value = null;
  modalImportExcel.value = true;
};

const handleFileInput = (files: FileList | null) => {
  if (files && files.length > 0) {
    importingFile.value = files.item(0);
  }
};

const confirmImportExcelFile = async () => {
  isImportExcelFormSubmitted.value = true;
  if (!importingFile.value) {
    return;
  }
  const formData = new FormData();
  formData.append("formFile", importingFile.value);
  await axios.post(`${groupId.value}/entries/ImportExcel`, formData);
  isImportExcelFormSubmitted.value = false;
  modalImportExcel.value = false;
  loadConfigurationEntries();
};

const formatedDateTime = (value: string | Date): string => {
  if (!value) return "";
  const date = new Date(value);
  return date.toLocaleDateString() + " " + date.toLocaleTimeString();
};

watch(groupId, loadConfigurationEntries);

onMounted(() => {
  void loadGroups().catch(() => {
    groupError.value = "Could not load configuration groups.";
  });
  loadConfigurationEntries();
});
</script>

<style scoped>
thead {
  color: #337ab7;
}

.col-form-label {
  text-align: right;
}
</style>
