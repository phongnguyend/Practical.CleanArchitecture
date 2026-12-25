package com.classifiedads.mobile.features.notifications

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CardColors
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.unit.dp
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeParseException
import java.time.format.FormatStyle
import java.time.format.TextStyle
import org.json.JSONObject

private fun localTime(value: String): LocalDateTime? {
    return try {
        val instant = try {
            OffsetDateTime.parse(value).toInstant()
        } catch (_: DateTimeParseException) {
            LocalDateTime.parse(value).toInstant(ZoneOffset.UTC)
        }
        LocalDateTime.ofInstant(instant, ZoneId.systemDefault())
    } catch (_: DateTimeParseException) {
        null
    }
}

@Composable
internal fun notificationCardColors(unread: Boolean): CardColors {
    val colors = MaterialTheme.colorScheme
    val background = when {
        !unread -> colors.surface
        colors.surface.luminance() < 0.5f -> Color(0xff27355b)
        else -> Color(0xffe8eeff)
    }
    return CardDefaults.cardColors(containerColor = background, contentColor = colors.onSurface)
}

@Composable
fun DatedMessages(items: List<JSONObject>, card: @Composable (JSONObject, String) -> Unit) {
    val locale = LocalConfiguration.current.locales[0]
    val dayFormat = remember(locale) { DateTimeFormatter.ofLocalizedDate(FormatStyle.MEDIUM).withLocale(locale) }
    val timeFormat = remember(locale) { DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT).withLocale(locale) }
    val today = LocalDate.now()
    val days = items.map { it to localTime(it.optString("createdAt")) }.groupBy { it.second?.toLocalDate() }
    for ((day, messages) in days) {
        val label = when (day) {
            today -> "Today"
            today.minusDays(1) -> "Yesterday"
            else -> day?.dayOfWeek?.getDisplayName(TextStyle.SHORT, locale)
        }
        val colors = MaterialTheme.colorScheme
        Row(
            Modifier.fillMaxWidth().padding(top = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (label != null) {
                Text(
                    label,
                    modifier = Modifier.background(colors.primaryContainer, RoundedCornerShape(9.dp)).padding(horizontal = 10.dp, vertical = 5.dp),
                    color = colors.onPrimaryContainer,
                    style = MaterialTheme.typography.labelLarge,
                )
            }
            Text(day?.format(dayFormat) ?: "Unknown date", color = colors.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
            HorizontalDivider(Modifier.weight(1f))
            Text(
                messages.size.toString(),
                modifier = Modifier.background(colors.surfaceVariant, RoundedCornerShape(16.dp)).padding(horizontal = 9.dp, vertical = 4.dp),
                style = MaterialTheme.typography.labelMedium,
            )
        }
        for ((item, created) in messages) {
            card(item, created?.format(timeFormat).orEmpty())
        }
    }
}
