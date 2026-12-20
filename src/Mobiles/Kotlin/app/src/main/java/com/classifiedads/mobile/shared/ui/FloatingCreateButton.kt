package com.classifiedads.mobile.shared.ui

import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

val LocalFloatingActionsVisible = compositionLocalOf { true }

@Composable
fun BoxScope.FloatingCreateButton(
    label: String,
    enabled: Boolean = true,
    inset: Dp = 0.dp,
    bottomInset: Dp = 0.dp,
    onClick: () -> Unit,
) {
    if (!LocalFloatingActionsVisible.current) {
        return
    }
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier.align(Alignment.BottomEnd).padding(inset).padding(bottom = bottomInset).heightIn(min = 56.dp),
        shape = RoundedCornerShape(20.dp),
        elevation = ButtonDefaults.buttonElevation(defaultElevation = 6.dp),
    ) {
        ActionLabel(label)
    }
}
