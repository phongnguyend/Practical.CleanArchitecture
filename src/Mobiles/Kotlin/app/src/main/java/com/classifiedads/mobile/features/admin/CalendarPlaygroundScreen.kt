package com.classifiedads.mobile.features.admin

import android.app.DatePickerDialog
import android.app.TimePickerDialog
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import com.classifiedads.mobile.R
import java.time.temporal.WeekFields
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.classifiedads.calendar.PhoneCalendar
import com.classifiedads.mobile.shared.ui.ActionLabel
import com.classifiedads.mobile.shared.ui.FloatingCreateButton
import org.json.JSONObject
import java.time.*
import java.time.format.DateTimeFormatter

private fun LocalDateTime.ms() = atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
private fun LocalDate.ms() = atStartOfDay().ms()
private fun Long.local() = Instant.ofEpochMilli(this).atZone(ZoneId.systemDefault()).toLocalDateTime()
private fun LocalDate.label(pattern: String) = format(DateTimeFormatter.ofPattern(pattern))

@Composable
fun CalendarPlaygroundScreen() {
    var date by remember { mutableStateOf(LocalDate.now()) }
    var mode by remember { mutableStateOf("Details") }
    var choosing by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<JSONObject?>(null) }
    val first = date.withDayOfMonth(1)
    val query = JSONObject().put("action", "load").put("start", first.ms()).put("end", first.plusMonths(1).ms())
    DeviceScreen("Calendar", query, PhoneCalendar::execute) { data, send ->
        val sources = data.rows("sources")
        val days = remember(data, first) {
            val events = data.rows("items")
            (1..first.lengthOfMonth()).associate { n ->
                val day = first.withDayOfMonth(n)
                val start = day.ms()
                val end = day.plusDays(1).ms()
                day to events.filter { it.getLong("start") < end && it.getLong("end") > start }
            }
        }
        val context = LocalContext.current
        val locale = LocalConfiguration.current.locales[0]
        val weekStart = WeekFields.of(locale).firstDayOfWeek.value
        LazyColumn(contentPadding = PaddingValues(bottom = 88.dp)) {
            item {
                DeviceCard {
                    Column(Modifier.padding(8.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(date.label("MMMM yyyy"), Modifier.weight(1f).clickable {
                                DatePickerDialog(context, { _, y, m, d -> date = LocalDate.of(y, m + 1, d) },
                                    date.year, date.monthValue - 1, date.dayOfMonth).show()
                            }.padding(start = 6.dp), fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
                            TextButton({ date = LocalDate.now() }, shape = RoundedCornerShape(12.dp), contentPadding = PaddingValues(horizontal = 6.dp),
                                colors = ButtonDefaults.textButtonColors(containerColor = deviceTint,
                                    contentColor = MaterialTheme.colorScheme.onSurface)) { ActionLabel("Today") }
                            MonthAction("Previous month", R.drawable.action_back) { date = first.minusMonths(1) }
                            MonthAction("Next month", R.drawable.action_next) { date = first.plusMonths(1) }
                            Box {
                                MonthAction("Calendar view", R.drawable.action_calendar) { choosing = true }
                                DropdownMenu(choosing, { choosing = false }) {
                                    for (option in listOf("Compact", "Stacked", "Details", "List")) {
                                        DropdownMenuItem({ ActionLabel(option) }, {
                                            mode = option
                                            choosing = false
                                        }, leadingIcon = {
                                            if (mode == option) {
                                                Icon(painterResource(R.drawable.action_check), null, Modifier.size(18.dp))
                                            }
                                        })
                                    }
                                }
                            }
                        }
                        if (mode != "List") {
                            Row {
                                for (index in 0..6) {
                                    val name = DayOfWeek.of((weekStart + index - 1) % 7 + 1)
                                        .getDisplayName(java.time.format.TextStyle.SHORT, locale)
                                    Box(Modifier.weight(1f).height(32.dp), contentAlignment = Alignment.Center) {
                                        Text(name, color = deviceMuted, fontSize = 12.sp)
                                    }
                                }
                            }
                            val offset = (first.dayOfWeek.value - weekStart + 7) % 7
                            for (week in 0..((offset + first.lengthOfMonth() - 1) / 7)) {
                                Row {
                                    for (index in 1..7) {
                                        val day = first.plusDays((week * 7 + index - offset - 1).toLong())
                                        val entries = days[day]
                                        if (entries == null) {
                                            Spacer(Modifier.weight(1f))
                                        } else {
                                            Day(day, entries, mode, day == date, Modifier.weight(1f)) { date = day }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            if (sources.isEmpty()) {
                item { Text("No writable calendar. Enable a calendar account and refresh.", Modifier.padding(top = 10.dp), color = deviceMuted) }
            }
            val visible = days.filter { if (mode == "List") it.value.isNotEmpty() else it.key == date }
            if (visible.isEmpty()) {
                item { EmptyAgenda() }
            }
            for ((day, events) in visible) {
                item {
                    Row(Modifier.padding(top = 18.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(day.label("EEEE, MMM d"), Modifier.weight(1f), fontSize = 19.sp, fontWeight = FontWeight.SemiBold)
                        Text(events.size.toString() + if (events.size == 1) " event" else " events", color = deviceMuted, fontSize = 13.sp)
                    }
                    if (events.isEmpty()) {
                        EmptyAgenda()
                    }
                }
                items(events.size) { i ->
                    val event = events[i]
                    val time = if (event.getBoolean("allDay")) "All day" else
                        event.getLong("start").local().toLocalTime().toString() + " - " +
                            event.getLong("end").local().toLocalTime()
                    Spacer(Modifier.height(10.dp))
                    DeviceCard {
                        Row(Modifier.clickable(enabled = event.getBoolean("editable")) { editing = event }
                            .padding(14.dp), verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Spacer(Modifier.size(4.dp, 60.dp).background(Color(event.getInt("color") or 0xff000000.toInt()), CircleShape))
                            Column(Modifier.weight(1f)) {
                                Text(time, color = deviceMuted, fontSize = 14.sp)
                                Text(event.getString("title").ifBlank { "Untitled" }, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
                                Text(listOf(event.optString("calendar"), event.optString("location")).filter(String::isNotEmpty)
                                    .joinToString("  \u00b7  "), color = deviceMuted, fontSize = 14.sp)
                            }
                            Icon(painterResource(if (event.getBoolean("editable")) R.drawable.action_next else R.drawable.action_lock),
                                if (event.getBoolean("editable")) null else "Read only", Modifier.size(18.dp), tint = deviceMuted)
                        }
                    }
                }
            }
        }
        if (sources.isNotEmpty()) {
            FloatingCreateButton("Add event", onClick = { editing = JSONObject() })
        }
        editing?.let { event ->
            EventEditor(event, date, sources, { editing = null }, send)
        }
    }
}

@Composable
private fun MonthAction(name: String, icon: Int, action: () -> Unit) {
    IconButton(action, Modifier.size(44.dp)) {
        Icon(painterResource(icon), name, Modifier.size(20.dp), tint = MaterialTheme.colorScheme.primary)
    }
}

@Composable
private fun EmptyAgenda() {
    Spacer(Modifier.height(10.dp))
    DeviceCard {
        Column(Modifier.padding(22.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Icon(painterResource(R.drawable.action_calendar), null, Modifier.size(28.dp), tint = MaterialTheme.colorScheme.primary)
            Spacer(Modifier.height(10.dp))
            Text("No events scheduled", style = MaterialTheme.typography.titleMedium)
            Text("Choose another date or add an event.", color = deviceMuted)
        }
    }
}

@Composable
private fun Day(day: LocalDate, events: List<JSONObject>, mode: String, selected: Boolean,
                modifier: Modifier, select: () -> Unit) {
    val height = when (mode) {
        "Compact" -> 46
        "Stacked" -> 58
        else -> if (events.size > 1) 80 else 64
    }
    val palette = MaterialTheme.colorScheme
    Column(modifier.height(height.dp)
        .clickable(onClick = select).clearAndSetSemantics {
            contentDescription = "Day " + day.dayOfMonth + ", " + day.label("MMMM yyyy") + ", " + events.size + " events"
            onClick {
                select()
                true
            }
        }.padding(2.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        val today = day == LocalDate.now()
        val accent = if (deviceDark) Color(0xff8077f8) else Color(0xff4f46e5)
        Box(Modifier.size(34.dp).background(if (selected) accent else Color.Transparent, CircleShape)
            .border(2.dp, if (today) accent else Color.Transparent, CircleShape), contentAlignment = Alignment.Center) {
            Text(day.dayOfMonth.toString(), color = if (selected) Color.White else if (today) accent else palette.onSurface,
                fontWeight = if (selected || today) FontWeight.Bold else FontWeight.Normal)
        }
        if (mode == "Compact") {
            Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                for (event in events.distinctBy { it.optInt("color") }.take(4)) {
                    Spacer(Modifier.size(5.dp).background(Color(event.getInt("color") or 0xff000000.toInt()), CircleShape))
                }
            }
        } else {
            for (event in events.take(if (mode == "Details") 2 else 3)) {
                val color = Color(event.getInt("color") or 0xff000000.toInt())
                if (mode == "Details") {
                    Text(event.optString("title"), Modifier.padding(top = 2.dp).fillMaxWidth()
                        .background(color.copy(alpha = .2f), RoundedCornerShape(5.dp)).padding(horizontal = 3.dp),
                        maxLines = 1, fontSize = 11.sp, lineHeight = 17.sp, overflow = TextOverflow.Ellipsis)
                } else {
                    Spacer(Modifier.padding(1.dp).size(30.dp, 4.dp).background(color, CircleShape))
                }
            }
        }
    }
}

@Composable
private fun EventEditor(event: JSONObject, date: LocalDate, sources: List<JSONObject>, close: () -> Unit, send: Send) {
    val existing = event.has("id")
    var title by remember { mutableStateOf(event.optString("title")) }
    var location by remember { mutableStateOf(event.optString("location")) }
    var source by remember { mutableStateOf(event.optString("source", sources.first().getString("id"))) }
    var allDay by remember { mutableStateOf(event.optBoolean("allDay")) }
    var start by remember { mutableStateOf(event.optLong("start", date.atTime(9, 0).ms()).local()) }
    var end by remember { mutableStateOf(event.optLong("end", start.plusHours(1).ms()).local()) }
    var deleting by remember { mutableStateOf(false) }
    val from = if (allDay) start.toLocalDate().ms() else start.ms()
    val until = if (allDay) end.toLocalDate().ms() else end.ms()
    if (deleting) {
        DeletePrompt(event.getString("title"), { deleting = false }) {
            close()
            send("delete", event)
        }
        return
    }
    AlertDialog(onDismissRequest = close, title = { Text(if (existing) "Edit event" else "Add event") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(title, { title = it }, label = { Text("Title") })
                OutlinedTextField(location, { location = it }, label = { Text("Location") })
                if (!existing) {
                    for (calendar in sources) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            RadioButton(source == calendar.getString("id"), { source = calendar.getString("id") })
                            Text(calendar.getString("name"))
                        }
                    }
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(allDay, {
                        allDay = it
                        if (it && end.toLocalDate() == start.toLocalDate()) {
                            end = end.plusDays(1)
                        }
                    })
                    Text("All day")
                }
                EventTime("Starts", start, allDay) { start = it }
                EventTime(if (allDay) "Ends (exclusive)" else "Ends", end, allDay) { end = it }
                if (until <= from) {
                    Text("End must follow start.", color = MaterialTheme.colorScheme.error)
                }
                if (existing) {
                    TextButton({ deleting = true }, colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error)) {
                        ActionLabel("Delete")
                    }
                }
            }
        },
        dismissButton = { TextButton(close) { ActionLabel("Cancel") } },
        confirmButton = {
            Button({
                send("save", JSONObject(event.toString()).put("title", title.trim()).put("location", location)
                    .put("source", source).put("allDay", allDay).put("start", from).put("end", until))
                close()
            }, enabled = title.isNotBlank() && until > from) { ActionLabel("Save") }
        })
}

@Composable
private fun EventTime(label: String, date: LocalDateTime, allDay: Boolean, change: (LocalDateTime) -> Unit) {
    val context = LocalContext.current
    Text(label)
    Row {
        TextButton({
            DatePickerDialog(context, { _, y, m, d -> change(LocalDate.of(y, m + 1, d).atTime(date.toLocalTime())) },
                date.year, date.monthValue - 1, date.dayOfMonth).show()
        }) {
            Icon(painterResource(R.drawable.action_calendar), null, Modifier.size(18.dp))
            Spacer(Modifier.width(6.dp))
            Text(date.toLocalDate().toString())
        }
        if (!allDay) {
            TextButton({
                TimePickerDialog(context, { _, h, m -> change(date.toLocalDate().atTime(h, m)) },
                    date.hour, date.minute, true).show()
            }) {
                Icon(painterResource(R.drawable.action_history), null, Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text(date.toLocalTime().toString())
            }
        }
    }
}
