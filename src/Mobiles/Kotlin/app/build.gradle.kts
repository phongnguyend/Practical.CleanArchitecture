import groovy.json.JsonSlurper
import groovy.json.JsonOutput
import java.security.cert.CertificateFactory

plugins {
    id("com.android.application")
    id("io.sentry.android.gradle")
    id("org.jetbrains.kotlin.plugin.compose")
}
val sentryFile = rootProject.file("sentry.config.json")
val sentryConfig = if (sentryFile.isFile) JsonSlurper().parse(sentryFile) as Map<*, *> else emptyMap<String, Any>()
val sentryUploads = !System.getenv("SENTRY_AUTH_TOKEN").isNullOrBlank() && !System.getenv("SENTRY_ORG").isNullOrBlank() && !System.getenv("SENTRY_PROJECT").isNullOrBlank()
sentry {
    org.set(System.getenv("SENTRY_ORG"))
    projectName.set(System.getenv("SENTRY_PROJECT"))
    authToken.set(System.getenv("SENTRY_AUTH_TOKEN"))
    autoUploadProguardMapping.set(sentryUploads)
    uploadNativeSymbols.set(sentryUploads)
    includeSourceContext.set(false)
    tracingInstrumentation.enabled.set(false)
    autoInstallation.enabled.set(false)
}
val pushEnabled = providers.gradleProperty("pushNotificationsEnabled").orNull == "true"
val crashlyticsEnabled = providers.gradleProperty("crashlyticsEnabled").orNull == "true"
if (crashlyticsEnabled || pushEnabled) {
    require(file("google-services.json").isFile) {
        "Crashlytics requires app/google-services.json"
    }
    apply(plugin = "com.google.gms.google-services")
    // The bundled Crashlytics SDK initializes with Firebase even when collection is disabled.
    // Generate its required build ID for push-only builds as well.
    apply(plugin = "com.google.firebase.crashlytics")
}
fun setting(name: String, fallback: String) = "\"" + providers.gradleProperty(name).getOrElse(fallback).replace("\\", "\\\\").replace("\"", "\\\"") + "\""
// Opt in to one local public certificate; generated resources are debug-only.
val debugCertificatePath = providers.gradleProperty("debugCertificatePath")
val localCertificateResources = layout.buildDirectory.dir("generated/localCertificate/res")
val generateLocalCertificateResources = tasks.register("generateLocalCertificateResources") {
    inputs.property("certificatePath", debugCertificatePath.orElse(""))
    if (debugCertificatePath.isPresent) inputs.file(debugCertificatePath)
    outputs.dir(localCertificateResources)
    doLast {
        val output = localCertificateResources.get().asFile
        output.resolve("raw/local_development_certificate.cer").delete()
        output.resolve("xml/local_certificate_security_config.xml").delete()
        if (debugCertificatePath.isPresent) {
            val source = file(debugCertificatePath.get())
            val certificate = source.inputStream().use {
                CertificateFactory.getInstance("X.509").generateCertificate(it)
            }
            output.resolve("raw/local_development_certificate.cer").apply {
                parentFile.mkdirs()
                writeBytes(certificate.encoded)
            }
            output.resolve("xml/local_certificate_security_config.xml").apply {
                parentFile.mkdirs()
                writeText("""
                    <network-security-config>
                        <base-config cleartextTrafficPermitted="false"><trust-anchors><certificates src="system" /></trust-anchors></base-config>
                        <domain-config cleartextTrafficPermitted="false">
                            <domain includeSubdomains="false">localhost</domain>
                            <trust-anchors><certificates src="system" /><certificates src="@raw/local_development_certificate" /></trust-anchors>
                        </domain-config>
                    </network-security-config>
                """.trimIndent())
            }
        }
    }
}
android {
    namespace = "com.classifiedads.mobile"
    compileSdk {
        version = release(37) {
            minorApiLevel = 1
        }
    }
    defaultConfig {
        buildConfigField("boolean", "SENTRY_ENABLED", (sentryConfig["SENTRY_ENABLED"] == true).toString())
        for (key in listOf("SENTRY_DSN", "SENTRY_ENVIRONMENT", "SENTRY_RELEASE")) {
            buildConfigField("String", key, JsonOutput.toJson(sentryConfig[key]?.toString() ?: ""))
        }
        buildConfigField("boolean", "PUSH_NOTIFICATIONS_ENABLED", pushEnabled.toString())
        applicationId = "com.classifiedads.mobile.kotlin"
        minSdk = 26
        targetSdk = 37
        versionCode = 1
        versionName = "1.0.0"
        buildConfigField("boolean", "CRASHLYTICS_ENABLED", crashlyticsEnabled.toString())
        manifestPlaceholders["appAuthRedirectScheme"] = "classifiedads.kotlin"
        buildConfigField("String", "API_URL", setting("apiUrl", "https://localhost:44312/api/"))
        buildConfigField("String", "AUTHORITY", setting("authority", "https://localhost:44367"))
        buildConfigField("String", "NOTIFICATION_URL", setting("notificationUrl", "https://localhost:44312/hubs/notification"))
    }
    buildFeatures { compose = true; buildConfig = true }
    buildTypes.getByName("debug") {
        manifestPlaceholders["debugNetworkSecurityConfig"] = if (debugCertificatePath.isPresent)
            "@xml/local_certificate_security_config" else "@xml/debug_network_security_config"
    }
    sourceSets.getByName("debug").res.srcDir(localCertificateResources.get().asFile)
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}
tasks.configureEach {
    if (name == "preDebugBuild") dependsOn(generateLocalCertificateResources)
}
dependencies {
    implementation("com.google.firebase:firebase-messaging")
    implementation("io.sentry:sentry-android:8.67.0")
    implementation(platform("com.google.firebase:firebase-bom:35.2.0"))
    implementation("com.google.firebase:firebase-crashlytics")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
    implementation(platform("androidx.compose:compose-bom:2026.12.00"))
    implementation("androidx.activity:activity-compose:1.13.0")
    implementation("androidx.appcompat:appcompat:1.8.0")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui-tooling-preview")
    debugImplementation("androidx.compose.ui:ui-tooling")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.11.1")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.11.1")
    implementation("androidx.core:core-ktx:1.19.1")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-rx3:1.11.0")
    implementation("net.openid:appauth:0.11.1")
    implementation("com.squareup.okhttp3:okhttp:5.5.1")
    implementation("com.microsoft.signalr:signalr:11.0.0")
}
