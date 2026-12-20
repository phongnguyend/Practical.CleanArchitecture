package com.classifiedads.mobile.shared.ui

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import com.classifiedads.mobile.R

data class ScreenBack(val label: String, val go: () -> Unit)

val LocalScreenBack = compositionLocalOf<ScreenBack?> { null }

@Composable
fun ScreenHeader(
    title: String,
    back: ScreenBack? = LocalScreenBack.current,
    busy: Boolean = false,
    refreshLabel: String = "Refresh",
    refresh: (() -> Unit)? = null,
) {
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
        if (back != null) {
            HeaderButton(back.label, R.drawable.action_back, true, back.go)
        }
        Text(title, modifier = Modifier.weight(1f), style = MaterialTheme.typography.headlineSmall)
        if (refresh != null) {
            HeaderButton(refreshLabel, R.drawable.action_refresh, !busy, refresh)
        }
    }
}

@Composable
private fun HeaderButton(label: String, icon: Int, enabled: Boolean, click: () -> Unit) {
    OutlinedIconButton(
        onClick = click,
        enabled = enabled,
        modifier = Modifier.size(44.dp),
        shape = MaterialTheme.shapes.medium,
        colors = IconButtonDefaults.outlinedIconButtonColors(containerColor = MaterialTheme.colorScheme.surface),
    ) {
        Icon(painterResource(icon), contentDescription = label, modifier = Modifier.size(21.dp))
    }
}
