plugins { id("com.android.application") }

val deviceApp = providers.gradleProperty("deviceApp").orElse(providers.gradleProperty("calendarApp")).orElse("Kotlin").get()

android {
    // Compile one app's native playgrounds into the isolated test harness.
    sourceSets.getByName("debug") {
        for (feature in listOf("Calendar", "Contacts")) {
            val folder = feature.lowercase()
            val source = when (deviceApp) {
                "Kotlin" -> "Kotlin/app/src/main/java/com/classifiedads/$folder"
                "Capacitor", "Flutter" -> "$deviceApp/android/app/src/main/java/com/classifiedads/$folder"
                "ReactNative" -> "ReactNative/modules/phone-$folder/android/src/main/java/com/classifiedads/$folder"
                "MAUI" -> "MAUI/App/Platforms/Android/$feature"
                else -> error("Unknown mobile app: $deviceApp")
            }
            java.srcDir("../../../$source")
            java.srcDir("src/$folder/java")
        }
        manifest.srcFile("src/playgrounds/AndroidManifest.xml")
    }
    namespace = "com.classifiedads.mobile.uitests"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.classifiedads.mobile.uitests"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    if (deviceApp == "Kotlin") {
        debugImplementation("androidx.appcompat:appcompat:1.8.0")
    }
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.uiautomator:uiautomator:2.3.0")
    androidTestImplementation("junit:junit:4.13.2")
}
