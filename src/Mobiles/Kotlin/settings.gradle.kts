pluginManagement {
    repositories {
        exclusiveContent {
            forRepository {
                mavenCentral()
            }
            filter {
                includeGroup("io.sentry")
            }
        }
        google()
        mavenCentral()
        gradlePluginPortal()
    }
    resolutionStrategy {
        eachPlugin {
            if (requested.id.id == "io.sentry.android.gradle") {
                // Resolve the published implementation without the plugin marker redirect.
                useModule("io.sentry:sentry-android-gradle-plugin:${requested.version}")
            }
        }
    }
}
dependencyResolutionManagement { repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS); repositories { google(); mavenCentral() } }
rootProject.name = "ClassifiedAdsMobile"
include(":app")
