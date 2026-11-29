package com.classifiedads.mobile.features.configurationgroups

import android.net.Uri
import com.classifiedads.mobile.core.network.Api
import com.classifiedads.mobile.shared.model.RecordRepository
import com.classifiedads.mobile.shared.model.objects
import org.json.JSONArray
import org.json.JSONObject

class ConfigurationEntryRepository(val api: Api, val groupId: String) : RecordRepository<ConfigurationEntry> {
    override suspend fun list() =
        (api.json("configurationgroups/$groupId/entries") as JSONArray).objects().map(ConfigurationEntry::fromJson)

    override suspend fun get(id: String) =
        ConfigurationEntry.fromJson(
            api.json("configurationgroups/$groupId/entries/${Uri.encode(id)}") as JSONObject
        )

    override suspend fun remove(id: String) {
        api.json("configurationgroups/$groupId/entries/${Uri.encode(id)}", "DELETE")
    }

    override suspend fun save(value: ConfigurationEntry, file: Uri?) {
        api.json(
            "configurationgroups/$groupId/entries" + if (value.id.isEmpty()) "" else "/${Uri.encode(value.id)}",
            if (value.id.isEmpty()) "POST" else "PUT",
            value.copy(groupId = groupId).toPayload(),
        )
    }

    suspend fun importFile(file: Uri) {
        api.upload("configurationgroups/$groupId/entries/ImportExcel", file)
    }
}
