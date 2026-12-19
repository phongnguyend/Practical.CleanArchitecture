plugins { id("com.android.application") }

android {
    // Compile the selected app's own calendar implementation into the isolated test harness.
    val calendarApp = providers.gradleProperty("calendarApp").orElse("Kotlin").get()
    val calendarSource = when (val app = calendarApp) {
        "Kotlin" -> "Kotlin/app/src/main/java/com/classifiedads/calendar"
        "Capacitor", "Flutter" -> "$app/android/app/src/main/java/com/classifiedads/calendar"
        "ReactNative" -> "ReactNative/modules/phone-calendar/android/src/main/java/com/classifiedads/calendar"
        "MAUI" -> "MAUI/App/Platforms/Android/Calendar"
        else -> error("Unknown calendarApp: $app")
    }
    sourceSets.getByName("debug") {
        java.srcDir("../../../$calendarSource")
        java.srcDir("src/calendar/java")
        manifest.srcFile("src/calendar/AndroidManifest.xml")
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
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.uiautomator:uiautomator:2.3.0")
    androidTestImplementation("junit:junit:4.13.2")
}
