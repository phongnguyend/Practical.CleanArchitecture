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
    ReactNativeUiTest.Home.class,
    ReactNativeUiTest.Products.class,
    ReactNativeUiTest.Files.class,
    ReactNativeUiTest.Users.class,
    ReactNativeUiTest.Roles.class,
    ReactNativeUiTest.Configuration.class,
    ReactNativeUiTest.Navigation.class,
    ReactNativeUiTest.Admin.class,
    ReactNativeUiTest.Notifications.class
})
public class ReactNativeUiTest {
    public static class Home extends HomeUiTests {
        public Home() { super("reactnative", "com.classifiedads.mobile.reactnative", ".MainActivity"); }
    }
    public static class Products extends ProductsUiTests {
        public Products() { super("reactnative", "com.classifiedads.mobile.reactnative", ".MainActivity"); }
    }
    public static class Files extends FilesUiTests {
        public Files() {
            super("reactnative", "com.classifiedads.mobile.reactnative", ".MainActivity");
        }
    }
    public static class Users extends UsersUiTests {
        public Users() { super("reactnative", "com.classifiedads.mobile.reactnative", ".MainActivity"); }
    }
    public static class Roles extends RolesUiTests {
        public Roles() { super("reactnative", "com.classifiedads.mobile.reactnative", ".MainActivity"); }
    }
    public static class Configuration extends ConfigurationGroupsUiTests {
        public Configuration() { super("reactnative", "com.classifiedads.mobile.reactnative", ".MainActivity"); }
    }
    public static class Navigation extends NavigationUiTests {
        public Navigation() { super("reactnative", "com.classifiedads.mobile.reactnative", ".MainActivity"); }
    }
    // Explicit selection only: requires enrolled emulator biometrics.
    public static class Biometrics extends BiometricsUiTests {
        public Biometrics() {
            super("reactnative", "com.classifiedads.mobile.reactnative", ".MainActivity");
        }
    }
    public static class Notifications extends NotificationsUiTests {
        public Notifications() {
            super("reactnative", "com.classifiedads.mobile.reactnative", ".MainActivity");
        }
    }
    public static class Admin extends AdminUiTests {
        public Admin() {
            super("reactnative", "com.classifiedads.mobile.reactnative", ".MainActivity");
        }
    }
}
