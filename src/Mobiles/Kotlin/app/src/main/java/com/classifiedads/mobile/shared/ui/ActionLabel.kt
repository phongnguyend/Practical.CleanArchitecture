package com.classifiedads.mobile.shared.ui

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import com.classifiedads.mobile.R

@Composable
fun ActionLabel(label: String) {
    val icon = when (label) {
        "Back to groups" -> R.drawable.action_back
        "Back to Admin" -> R.drawable.action_back
        "Back to Playgrounds" -> R.drawable.action_back
        "Back to Notifications" -> R.drawable.action_back
        "Web Push" -> R.drawable.action_notifications
        "Record non-fatal test report" -> R.drawable.action_configuration
        "Record non-fatal test event" -> R.drawable.action_roles
        "Trigger test crash" -> R.drawable.action_close
        "Mark as read" -> R.drawable.action_check
        "Manage permissions" -> R.drawable.action_roles
        "Reload permissions" -> R.drawable.action_refresh
        "Save permissions" -> R.drawable.action_save
        "Assign user" -> R.drawable.action_add
        "Remove" -> R.drawable.action_delete
        "Close menu" -> R.drawable.action_close
        "Crashlytics" -> R.drawable.action_configuration
        "Sentry" -> R.drawable.action_roles
        "View entries" -> R.drawable.action_view
        "Open in Contacts" -> R.drawable.action_users
        "Call" -> R.drawable.action_phone
        "Calendar view" -> R.drawable.action_calendar
        "Open settings" -> R.drawable.action_configuration
        "Next month" -> R.drawable.action_next
        "Previous month" -> R.drawable.action_back
        "Message" -> R.drawable.action_message
        "All" -> R.drawable.action_users
        "Phone" -> R.drawable.action_phone
        "Today" -> R.drawable.action_today
        "Compact" -> R.drawable.action_compact
        "Stacked" -> R.drawable.action_stacked
        "Details" -> R.drawable.action_details
        "List" -> R.drawable.action_list
        "Allow calendar access" -> R.drawable.action_calendar
        "Allow contacts access" -> R.drawable.action_users
        "Email" -> R.drawable.action_mail
        "SMS" -> R.drawable.action_notifications
        "Dismiss error" -> R.drawable.action_close
        "Home" -> R.drawable.action_home
        "Products" -> R.drawable.action_products
        "Files" -> R.drawable.action_files
        "Users", "Contacts" -> R.drawable.action_users
        "Roles" -> R.drawable.action_roles
        "Admin" -> R.drawable.action_configuration
        "Playgrounds" -> R.drawable.action_configuration
        "Configuration Groups" -> R.drawable.action_configuration
        "Audit logs" -> R.drawable.action_history
        "Mobile Push" -> R.drawable.action_notifications
        "In-App" -> R.drawable.action_notifications
        "Queue message" -> R.drawable.action_notifications
        "Create notification" -> R.drawable.action_notifications
        "Enable notifications" -> R.drawable.action_notifications
        "Send test notification" -> R.drawable.action_notifications
        "Notifications" -> R.drawable.action_notifications
        "Practical.CleanArchitecture" -> R.drawable.action_link
        "Sign out" -> R.drawable.action_logout
        "Add new", "Add event", "Add contact" -> R.drawable.action_add
        "Add group" -> R.drawable.action_add
        "Edit" -> R.drawable.action_edit
        "Delete" -> R.drawable.action_delete
        "View event details" -> R.drawable.action_view
        "Hide event details" -> R.drawable.action_view
        "Open notification" -> R.drawable.action_view
        "View" -> R.drawable.action_view
        "History" -> R.drawable.action_history
        "Diagnostics" -> R.drawable.action_history
        "Refresh queue" -> R.drawable.action_refresh
        "Refresh messages" -> R.drawable.action_refresh
        "Refresh inbox" -> R.drawable.action_refresh
        "Refresh" -> R.drawable.action_refresh
        "Save" -> R.drawable.action_save
        "Cancel" -> R.drawable.action_close
        "Disable notifications" -> R.drawable.action_close
        "Close" -> R.drawable.action_close
        "Confirm" -> R.drawable.action_check
        "Back" -> R.drawable.action_back
        "Previous" -> R.drawable.action_back
        "Download" -> R.drawable.action_download
        "Upload" -> R.drawable.action_upload
        "Upload file" -> R.drawable.action_upload
        "Import" -> R.drawable.action_upload
        "Export CSV" -> R.drawable.action_download
        "Export PDF" -> R.drawable.action_download
        "Copy JSON" -> R.drawable.action_copy
        "Copied" -> R.drawable.action_check
        "Show JSON" -> R.drawable.action_view
        "Hide JSON" -> R.drawable.action_view
        "Theme" -> R.drawable.action_theme
        "Next" -> R.drawable.action_next
        "Choose file" -> R.drawable.action_files
        "Show more" -> R.drawable.action_add
        "Calendar" -> R.drawable.action_calendar
        "Location" -> R.drawable.action_location
        "Find my location" -> R.drawable.action_location
        "Open in Maps" -> R.drawable.action_location
        "Stop recording" -> R.drawable.action_voice
        "Back to Media" -> R.drawable.action_back
        "Share" -> R.drawable.action_upload
        "Preview" -> R.drawable.action_image
        "Undo", "Discard changes" -> R.drawable.action_back
        "Media" -> R.drawable.action_image
        "Take picture" -> R.drawable.action_photo
        "Record voice" -> R.drawable.action_voice
        "Record video" -> R.drawable.action_video
        "Record screen" -> R.drawable.action_share_screen
        "Scan QR" -> R.drawable.action_qr
        "Draw signature" -> R.drawable.action_edit
        "Choose date/time" -> R.drawable.action_calendar
        "Choose date and time" -> R.drawable.action_calendar
        "Choose date" -> R.drawable.action_calendar
        "Choose time" -> R.drawable.action_history
        "Clear" -> R.drawable.action_close
        "Sign in" -> R.drawable.action_link
        "Done" -> R.drawable.action_check
        "Unlock with biometrics" -> R.drawable.action_lock
        "Enable biometric login" -> R.drawable.action_lock
        "Disable biometric login" -> R.drawable.action_lock
        "Lock app" -> R.drawable.action_lock
        "Set password" -> R.drawable.action_lock
        "Reset email" -> R.drawable.action_mail
        "Confirm email" -> R.drawable.action_mail
        "Keep editing" -> R.drawable.action_edit
        "Discard" -> R.drawable.action_delete
        "Export XLSX" -> R.drawable.action_download
        "Show Image" -> R.drawable.action_image
        "Hide Image" -> R.drawable.action_image
        "system" -> R.drawable.action_configuration
        "light" -> R.drawable.action_theme
        "dark" -> R.drawable.action_theme
        "System" -> R.drawable.action_configuration
        "Light" -> R.drawable.action_theme
        "Dark" -> R.drawable.action_theme
        else -> if (label.startsWith("Destination:")) R.drawable.action_view else null
    }
    Row(Modifier.heightIn(min = 32.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally)) {
        if (icon != null) {
            Icon(painterResource(icon), contentDescription = null, modifier = Modifier.size(18.dp))
        }
        Text(label, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
    }
}
