package com.classifiedads.mobile.uitests;

import com.classifiedads.mobile.uitests.features.biometrics.BiometricsUiTests;
import com.classifiedads.mobile.uitests.features.admin.AdminUiTests;
import org.junit.runner.RunWith;
import com.classifiedads.mobile.uitests.features.notifications.NotificationsUiTests;
import org.junit.runners.Suite;
import com.classifiedads.mobile.uitests.features.home.HomeUiTests;
import com.classifiedads.mobile.uitests.features.products.ProductsUiTests;
import com.classifiedads.mobile.uitests.features.files.FilesUiTests;
import com.classifiedads.mobile.uitests.features.users.UsersUiTests;
import com.classifiedads.mobile.uitests.features.roles.RolesUiTests;
import com.classifiedads.mobile.uitests.features.configuration.ConfigurationGroupsUiTests;
import com.classifiedads.mobile.uitests.features.navigation.NavigationUiTests;

@RunWith(Suite.class)
@Suite.SuiteClasses({
    FlutterUiTest.Home.class,
    FlutterUiTest.Products.class,
    FlutterUiTest.Files.class,
    FlutterUiTest.Users.class,
    FlutterUiTest.Roles.class,
    FlutterUiTest.Configuration.class,
    FlutterUiTest.Navigation.class,
    FlutterUiTest.Admin.class,
    FlutterUiTest.Notifications.class
})
public class FlutterUiTest {
    public static class Home extends HomeUiTests {
        public Home() {
            super("flutter", "com.classifiedads.mobile.flutter", ".MainActivity");
        }
    }
    public static class Products extends ProductsUiTests {
        public Products() {
            super("flutter", "com.classifiedads.mobile.flutter", ".MainActivity");
        }
    }
    public static class Files extends FilesUiTests {
        public Files() {
            super("flutter", "com.classifiedads.mobile.flutter", ".MainActivity");
        }
    }
    public static class Users extends UsersUiTests {
        public Users() {
            super("flutter", "com.classifiedads.mobile.flutter", ".MainActivity");
        }
    }
    public static class Roles extends RolesUiTests {
        public Roles() {
            super("flutter", "com.classifiedads.mobile.flutter", ".MainActivity");
        }
    }
    public static class Configuration extends ConfigurationGroupsUiTests {
        public Configuration() {
            super("flutter", "com.classifiedads.mobile.flutter", ".MainActivity");
        }
    }
    public static class Navigation extends NavigationUiTests {
        public Navigation() {
            super("flutter", "com.classifiedads.mobile.flutter", ".MainActivity");
        }
    }
    // Explicit selection only: requires enrolled emulator biometrics.
    public static class Biometrics extends BiometricsUiTests {
        public Biometrics() {
            super("flutter", "com.classifiedads.mobile.flutter", ".MainActivity");
        }
    }
    public static class Notifications extends NotificationsUiTests {
        public Notifications() {
            super("flutter", "com.classifiedads.mobile.flutter", ".MainActivity");
        }
    }
    public static class Admin extends AdminUiTests {
        public Admin() {
            super("flutter", "com.classifiedads.mobile.flutter", ".MainActivity");
        }
    }
}
