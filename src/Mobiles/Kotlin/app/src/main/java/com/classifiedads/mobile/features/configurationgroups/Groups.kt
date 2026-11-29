package com.classifiedads.mobile.features.configurationgroups

import android.net.Uri
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.ui.Modifier
import androidx.compose.material3.*
import androidx.compose.runtime.*
import com.classifiedads.mobile.core.network.Api
import com.classifiedads.mobile.shared.model.*
import com.classifiedads.mobile.shared.ui.*
import org.json.JSONArray
import org.json.JSONObject

data class ConfigurationGroup(override val id: String = "", val name: String = "") : Entity {
    fun json() = JSONObject().put("id", id).put("name", name)
    companion object {
        fun parse(value: JSONObject) = ConfigurationGroup(value.optString("id"), value.optString("name"))
    }
}
private class GroupRepository(val api: Api) : RecordRepository<ConfigurationGroup> {
    val path = "configurationgroups"
    override suspend fun list() = (api.json(path) as JSONArray).objects().map(ConfigurationGroup::parse)
    override suspend fun get(id: String) = ConfigurationGroup.parse(api.json("$path/$id") as JSONObject)
    override suspend fun save(value: ConfigurationGroup, file: Uri?) {
        api.json(path + if (value.id.isEmpty()) "" else "/${value.id}", if (value.id.isEmpty()) "POST" else "PUT", JSONObject().put("name", value.name.trim()))
    }
    override suspend fun remove(id: String) {
        api.json("$path/$id", "DELETE")
    }
}
@Composable
fun ConfigurationGroups(api: Api, open: (ConfigurationGroup) -> Unit) {
    val repository = remember(api) { GroupRepository(api) }
    RecordPage(title = "Configuration Groups", createTitle = "Add group", showSummary = false, repository = repository, empty = { ConfigurationGroup() },
        label = { it.name }, searchText = { it.name }, serialize = { it.json() },
        validate = { if (it.name.isBlank()) "Group name is required." else if (it.name.trim().length > 200) "Group name must be at most 200 characters." else null },
        form = { value, change, _, _, busy -> TextInput("Group name", value.name, { change(value.copy(name = it)) }, disabled = busy) },
        summary = { Text(it.name) }, details = { Text(it.name) },
        primaryAction = { value, busy ->
            Button(onClick = { open(value) }, enabled = !busy, modifier = Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.small) {
                ActionLabel("View entries")
            }
        },
    )
}
