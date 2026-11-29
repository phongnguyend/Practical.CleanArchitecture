package com.classifiedads.mobile.features.configurationgroups

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import com.classifiedads.mobile.core.network.Api
import com.classifiedads.mobile.shared.ui.*

@Composable
fun ConfigurationEntryScreen(api: Api) {
    var group by remember { mutableStateOf<ConfigurationGroup?>(null) }
    val selected = group
    if (selected == null) {
        ConfigurationGroups(api) { group = it }
    } else {
        key(selected.id) {
            ConfigurationEntryList(api, selected) { group = null }
        }
    }
}

@Composable
private fun ConfigurationEntryList(api: Api, group: ConfigurationGroup, back: () -> Unit) {
    val repository = remember(api, group.id) { ConfigurationEntryRepository(api, group.id) }
    val context = LocalContext.current
    var showImages by remember { mutableStateOf(false) }
    var ratingMessage by remember { mutableStateOf("") }
    RecordPage(
        title = "Configuration Entries (${group.name})",
        leading = { OutlinedButton(onClick = back, shape = MaterialTheme.shapes.small) { ActionLabel("Back to groups") } },
        repository = repository,
        empty = { ConfigurationEntry(groupId = group.id) },
        label = { it.key },
        searchText = { it.toJson().toString() },
        serialize = { it.toJson() },
        validate = { it.validate() },
        form = { value, change, file, pick, busy ->
            ConfigurationEntryForm(value, change, file, pick, busy, api::fileName)
        },
        summary = { value -> ConfigurationEntrySummary(value) },
        details = { ConfigurationEntryDetails(it) },
        toolbar = { reload ->
            ImportButton(".xlsx", api::fileName, repository::importFile, reload)
            OperationButton("Export XLSX") {
                context.startActivity(
                    api.download("configurationgroups/${group.id}/entries/ExportAsExcel", "ConfigurationEntries.xlsx")
                )
            }
        },
    )
}
