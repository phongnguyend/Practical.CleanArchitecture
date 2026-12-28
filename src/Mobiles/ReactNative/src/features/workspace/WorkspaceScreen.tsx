import { WorkspaceLayout, useBarPadding, WorkspaceScroll, WorkspaceBar, useWorkspaceBars, useWorkspaceScroll } from "../../shared/ui/WorkspaceScroll";
import CalendarPlaygroundScreen from "../admin/CalendarPlaygroundScreen";
import ContactsPlaygroundScreen from "../admin/ContactsPlaygroundScreen";
import { api } from "../../core/network/api";
import { registerDevice } from "../../core/auth/deviceRegistration";
import { PermissionKeys, type PermissionKey } from "../../core/auth/permissionKeys";
import { onSessionExpired, sessionUnlocked, biometricEnabled, biometricAvailable, enableBiometrics, disableBiometrics, unlockSession, lockSession } from "../../core/auth/session";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  AppState,
  Pressable,
  Modal,
  Image,
  ScrollView,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  Appearance,
  login,
  logout,
  notifications,
  readTheme,
  restore,
  saveTheme,
} from "../../core/services";
import { HomeInfo } from "../../shared/ui/record-ui";
import { actionIcons } from "../../shared/ui/action-icons";
import { Button, HomeButton, Sheet, Theme, useStyles } from "../../shared/ui/ui";
import AuditLogsScreen from "../auditlogs/AuditLogsScreen";
import ConfigurationEntryScreen from "../configurationgroups/ConfigurationEntryScreen";
import StoredFileScreen from "../files/StoredFileScreen";
import ProductScreen from "../products/ProductScreen";
import RoleScreen from "../roles/RoleScreen";
import UserScreen from "../users/UserScreen";
import { recordRefresh, resetRefreshStatus } from "../notifications/refreshStatus";
import AdminScreen, { type AdminPage } from "../admin/AdminScreen";
import NotificationInbox from "../notifications/NotificationInbox";
import { initializePush, syncPush, consumePush } from "../../core/notifications/push";
const unreadCountIntervalMs = 30_000;

const requiredPermissions: Record<string, PermissionKey> = {
  configurationgroups: PermissionKeys.GetConfigurationEntries,
  files: PermissionKeys.GetFiles,
  users: PermissionKeys.GetUsers,
  roles: PermissionKeys.GetRoles,
  products: PermissionKeys.GetProducts,
  auditlogentries: PermissionKeys.GetAuditLogs,
};

const destinations = [
  ["home", "Home"],
  ["products", "Products"],
  ["files", "Files"],
  ["users", "Users"],
  ["roles", "Roles"],
  ["configurationgroups", "Configuration Groups"],
  ["auditlogentries", "Audit logs"],
  ["admin", "Admin"],
];
export default function App() {
  const system = useColorScheme();
  const [appearance, setAppearance] = useState<Appearance>("system");
  useEffect(() => {
    void readTheme().then(setAppearance);
  }, []);
  return (
    <SafeAreaProvider>
      <Theme.Provider
        value={
          appearance === "dark" ||
          (appearance === "system" && system === "dark")
        }
      >
        <Workspace
          appearance={appearance}
          chooseTheme={(value) => {
            setAppearance(value);
            void saveTheme(value);
          }}
        />
      </Theme.Provider>
    </SafeAreaProvider>
  );
}
function Workspace({
  appearance,
  chooseTheme,
}: {
  appearance: Appearance;
  chooseTheme: (value: Appearance) => void;
}) {
  const s = useStyles();
  const dark = useContext(Theme);
  const route = useLocalSearchParams<{ section: string; adminPage?: AdminPage }>();
  const section = route.section === "notifications" || destinations.some(([key]) => key === route.section)
    ? route.section
    : "home";
  const [sessionState, setSessionState] = useState<"signedOut" | "signedIn" | "expired">("signedOut");
  const signedIn = sessionState !== "signedOut";
  const { progress, hide, measureHeader, measureFooter, space } = useWorkspaceBars(`${signedIn}:${section}:${route.adminPage}`);
  const [initializing, setInitializing] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [choosingTheme, setChoosingTheme] = useState(false),
    [signOut, setSignOut] = useState(false),
    [status, setStatus] = useState("Connecting…"),
    [toast, setToast] = useState(""),
    [foreground, setForeground] = useState(true);
  useEffect(() => {
    if (!signedIn) {
      return;
    }
    return onSessionExpired(() => {
      setSessionState(current => current === "signedIn" ? "expired" : current);
    });
  }, [signedIn]);
  function dismissExpiry() {
    setSessionState(current => current === "expired" ? "signedIn" : current);
  }
  useEffect(() => {
    if (signedIn) {
      void registerDevice().catch(() => console.warn("Device registration unavailable."));
    }
  }, [signedIn]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [permissions, setPermissions] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (!signedIn) {
      return;
    }
    let active = true;
    api("me/permissions").then((grants: { key: string }[]) => {
      if (active) {
        setPermissions(new Set(grants.map(grant => grant.key)));
      }
    }).catch(() => {
      if (active) {
        setPermissions(new Set());
        setToast("Unable to load permissions. Reopen the menu to retry.");
      }
    });
    return () => {
      active = false;
    };
  }, [signedIn, menuOpen]);
  const [unreadCount, setUnreadCount] = useState(0);
  const unread = useRef<{ active: boolean; request?: AbortController }>({ active: false });
  const refreshCount = useCallback(async (fromTimer = false) => {
    const state = unread.current;
    if (!state.active || (fromTimer && state.request)) {
      return;
    }
    state.request?.abort();
    const request = new AbortController();
    state.request = request;
    recordRefresh("Refreshing");
    try {
      const result = await api("notifications/unread-count", "GET", undefined, request);
      if (!request.signal.aborted && sessionUnlocked()) {
        setUnreadCount(result.unreadCount);
        recordRefresh("Refreshed");
      }
    } catch {
      if (!request.signal.aborted && sessionUnlocked()) {
        recordRefresh("Failed");
      }
    } finally {
      if (state.request === request) {
        state.request = undefined;
      }
    }
  }, []);
  useEffect(() => {
    if (!signedIn) {
      resetRefreshStatus();
      return;
    }
    if (!foreground) {
      return;
    }
    const state = unread.current;
    state.active = true;
    const initial = setTimeout(() => void refreshCount(), 0);
    const timer = setInterval(() => void refreshCount(true), unreadCountIntervalMs);
    return () => {
      state.active = false;
      state.request?.abort();
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [signedIn, foreground, refreshCount]);
  useEffect(() => {
    restore()
      .then(restored => setSessionState(restored ? "signedIn" : "signedOut"))
      .catch((e) => setError(String(e)))
      .finally(() => setInitializing(false));
  }, []);
  useEffect(() => {
    async function openNotification() {
      const target = await consumePush();
      if (target && sessionUnlocked()) {
        setMenuOpen(false);
        router.setParams({ section: target });
      }
    }
    void initializePush(() => void openNotification(), () => {
      setToast("You have a new notification.");
      void refreshCount();
    }).catch(() => undefined);
    if (signedIn && foreground) {
      void syncPush().catch(() => undefined);
      void openNotification();
    }
  }, [signedIn, foreground, refreshCount]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
      if (state !== "active") {
        setMenuOpen(false);
      }
      if (state === "background" && lockSession()) {
        setSessionState("signedOut");
        setToast("");
      }
    });
    return () => subscription.remove();
  }, []);
  useEffect(
    () =>
      signedIn && foreground
        ? notifications((message) => {
            if (!sessionUnlocked()) {
              return;
            }
            setToast(message);
          }, setStatus)
        : undefined,
    [signedIn, foreground],
  );
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  const devicePlaygroundOpen = section === "admin" && (route.adminPage === "calendar" || route.adminPage === "contacts");
  useEffect(() => {
    if (!devicePlaygroundOpen) {
      return;
    }
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      router.setParams({ adminPage: "playgrounds" });
      return true;
    });
    return () => back.remove();
  }, [devicePlaygroundOpen]);

  function navigate(key: string) {
    setMenuOpen(false);
    if (key !== section || key === "admin") {
      router.setParams({ section: key, adminPage: undefined });
    }
  }
  function reauthenticate() {
    setSessionState("signedOut");
    setUnreadCount(0);
    navigate("home");
    void authenticate(false, true);
  }
  async function authenticate(out = false, reauthenticate = false) {
    setBusy(true);
    setError("");
    try {
      if (out) {
        setSessionState("signedOut");
        navigate("home");
        await logout();
      } else {
        await login(reauthenticate);
        setSessionState("signedIn");
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function biometricAction(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError("Biometric authentication did not complete. Try again or sign in with Identity Server.");
    } finally {
      setBusy(false);
    }
  }
  function screen() {
    if (requiredPermissions[section] && !permissions?.has(requiredPermissions[section])) {
      return <Text style={s.text}>{permissions ? "You do not have permission to view this section." : "Checking permissions..."}</Text>;
    }
    switch (section) {
      case "products":
        return <ProductScreen />;
      case "files":
        return <StoredFileScreen />;
      case "users":
        return <UserScreen />;
      case "roles":
        return <RoleScreen />;
      case "configurationgroups":
        return <ConfigurationEntryScreen />;
      case "auditlogentries":
        return <AuditLogsScreen />;
      case "admin":
        return <AdminScreen onReauthenticate={reauthenticate} onCalendar={() => router.setParams({ adminPage: "calendar" })} signalRStatus={status} onInboxChanged={() => void refreshCount()} page={route.adminPage} onNavigate={(adminPage) => router.setParams({ adminPage })} />;
      case "notifications":
        return (
          <>
            <NotificationInbox onChanged={() => void refreshCount()} />
          </>
        );
      default:
        return (
          <>
            <HomeInfo />
            {(biometricEnabled() || biometricAvailable()) && <HomeButton disabled={busy}
              title={biometricEnabled() ? "Disable biometric login" : "Enable biometric login"}
              onPress={() => void biometricAction(biometricEnabled() ? disableBiometrics : enableBiometrics)} />}
            {biometricEnabled() && <HomeButton title="Lock app" onPress={() => {
              lockSession();
              setSessionState("signedOut");
              setToast("");
            }} />}
          </>
        );
    }
  }
  return (
    <SafeAreaView style={s.screen}>
      <StatusBar style={dark ? "light" : "dark"} />
      <View style={{ flex: 1, overflow: "hidden" }}>
        <WorkspaceBar progress={progress} measure={measureHeader} top>
          <View style={[s.header, { backgroundColor: s.screen.backgroundColor }]}>
            <Text style={[s.heading, { flex: 1 }]}>CLASSIFIED ADS (React Native)</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Button
                title={`Theme: ${appearance}`}
                icon="Theme"
                iconOnly
                onPress={() => setChoosingTheme(true)}
              />
            </View>
          </View>
        </WorkspaceBar>
        {initializing ? (
          <ActivityIndicator />
        ) : signedIn ? (
          <>
            {menuOpen && (
              <Modal transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
                <View style={{ flex: 1, flexDirection: "row", backgroundColor: "#0008" }}>
                  <SafeAreaView style={{ width: "84%", maxWidth: 320, backgroundColor: s.screen.backgroundColor }}>
                    <View style={s.header}>
                      <Text accessibilityRole="header" style={s.sectionTitle}>Menu</Text>
                      <Button title="Close menu" icon="Close" iconOnly onPress={() => setMenuOpen(false)} />
                    </View>
                    <ScrollView contentContainerStyle={{ padding: 12, gap: 6 }}>
                      {destinations.filter(([key]) => !requiredPermissions[key] || permissions?.has(requiredPermissions[key])).map(([key, title]) => (
                        <Pressable key={key} accessibilityRole="button" accessibilityLabel={title}
                          accessibilityState={{ selected: section === key }} onPress={() => navigate(key)}
                          style={[s.chip, section === key && s.selected, { borderRadius: 12, minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "flex-start", gap: 12 }]}>
                          <Image source={actionIcons[title]} accessible={false} style={{ width: 18, height: 18, tintColor: section === key ? s.buttonText.color : s.text.color }} />
                          <Text style={section === key ? s.buttonText : s.text}>{title}</Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                    <View style={{ padding: 12 }}>
                      <HomeButton danger disabled={busy} title="Sign out" onPress={() => {
                        setMenuOpen(false);
                        setSignOut(true);
                      }} />
                    </View>
                  </SafeAreaView>
                  <Pressable accessible={false} style={{ flex: 1 }} onPress={() => setMenuOpen(false)} />
                </View>
              </Modal>
            )}
            <WorkspaceScroll.Provider value={hide}>
              <WorkspaceLayout.Provider value={space}>
                <View style={{ flex: 1, paddingTop: devicePlaygroundOpen ? space.header : 0, paddingBottom: devicePlaygroundOpen ? space.footer : 0 }}>
                  {devicePlaygroundOpen && route.adminPage === "contacts" ? (
                    <ContactsPlaygroundScreen dark={dark} onBack={() => router.setParams({ adminPage: "playgrounds" })} />
                  ) : devicePlaygroundOpen ? (
                    <CalendarPlaygroundScreen dark={dark} onBack={() => router.setParams({ adminPage: "playgrounds" })} />
                  ) : ["products", "files", "users", "roles", "configurationgroups"].includes(section) ? (
                    screen()
                  ) : (
                    <WorkspaceBody
                      key={section === "admin" ? route.adminPage ?? "admin" : section}
                      contentContainerStyle={s.body}
                      keyboardShouldPersistTaps="handled"
                    >
                      {screen()}
                    </WorkspaceBody>
                  )}
                </View>
              </WorkspaceLayout.Provider>
            </WorkspaceScroll.Provider>
            <WorkspaceBar progress={progress} measure={measureFooter}>
              <View accessibilityElementsHidden={menuOpen} importantForAccessibility={menuOpen ? "no-hide-descendants" : "auto"}
                style={{ flexDirection: "row", backgroundColor: dark ? "#111827" : "white", borderTopWidth: 1, borderColor: dark ? "#334155" : "#e2e8f0" }}>
                {(["Home", "Admin", "Notifications", "Menu"] as const).map(title => {
                  const key = title.toLowerCase();
                  const menu = title === "Menu";
                  const selected = menu ? !["home", "admin", "notifications"].includes(section) : section === key;
                  const color = selected ? (dark ? "#87baff" : "#1463d6") : s.text.color;
                  const badge = title === "Notifications" && unreadCount > 0;
                  return (
                    <Pressable key={title} accessibilityRole="button" accessibilityLabel={menu ? "Open menu" : title}
                      accessibilityHint={badge ? `${unreadCount} unread notifications` : undefined}
                      accessibilityState={{ selected }} onPress={() => menu ? setMenuOpen(true) : navigate(key)}
                      style={({ pressed }) => ({ flex: 1, minHeight: 64, alignItems: "center", justifyContent: "center", gap: 4, opacity: pressed ? 0.6 : 1 })}>
                      {selected && <View style={{ position: "absolute", top: 0, width: "88%", height: 3, borderRadius: 2, backgroundColor: color }} />}
                      {menu ? (
                        <View style={{ height: 25, justifyContent: "center", gap: 5 }}>
                          {[0, 1, 2].map(line => <View key={line} style={{ width: 22, height: 2, borderRadius: 1, backgroundColor: color }} />)}
                        </View>
                      ) : <Image source={actionIcons[title]} accessible={false} style={{ width: 25, height: 25, tintColor: color }} />}
                      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color, fontSize: 12, fontWeight: "600" }}>{title}</Text>
                      {badge && (
                        <Text style={{ position: "absolute", top: 4, end: "12%", backgroundColor: "#b91c1c", borderRadius: 10, paddingHorizontal: 4,
                          color: "white", fontSize: 11, fontWeight: "700" }}>{unreadCount > 99 ? "99+" : unreadCount}</Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </WorkspaceBar>
          </>
        ) : (
          <ScrollView contentContainerStyle={[s.body, { paddingTop: space.header + 16 }]}>
            <Text style={s.title}>{biometricEnabled() ? "Workspace locked" : "Your workspace, anywhere."}</Text>
            {biometricEnabled() && <Button title="Unlock with biometrics" icon="Set password" disabled={busy}
              onPress={() => void biometricAction(async () => {
                await unlockSession();
                setSessionState("signedIn");
              })} />}
            {biometricEnabled() && <Text style={s.muted}>Or sign in with Identity Server to recover access or switch accounts.</Text>}
            <Button
              title="Sign in"
              variant="primary"
              disabled={busy}
              onPress={() => void authenticate()}
            />
          </ScrollView>
        )}
      </View>
      {!!error && <View style={[s.card, { marginHorizontal: 16, marginBottom: 12, flexDirection: "row", alignItems: "center" }]}>
        <Text accessibilityRole="alert" style={[s.error, { flex: 1 }]}>{error}</Text>
        <Button title="Dismiss error" icon="Close" iconOnly onPress={() => setError("")} />
      </View>}
      {!!toast && (
        <Text accessibilityRole="alert" style={s.toast}>
          {toast}
        </Text>
      )}
      {choosingTheme && (
        <Sheet
          title="Appearance"
          close={() => setChoosingTheme(false)}
          footer={
            <Button title="Done" onPress={() => setChoosingTheme(false)} />
          }
        >
          {(["system", "light", "dark"] as Appearance[]).map((value) => (
            <Button
              key={value}
              title={value}
              onPress={() => {
                chooseTheme(value);
                setChoosingTheme(false);
              }}
            />
          ))}
        </Sheet>
      )}
      {sessionState === "expired" && !signOut && (
        <Sheet
          title="Session expired"
          close={dismissExpiry}
          footer={
            <>
              <Button title="Cancel" onPress={dismissExpiry} />
              <Button title="Sign in" variant="primary" disabled={busy} onPress={() => {
                setSessionState("signedOut");
                setUnreadCount(0);
                navigate("home");
                void authenticate();
              }} />
            </>
          }
        >
          <Text style={s.text}>Sign in again to continue.</Text>
        </Sheet>
      )}
      {signOut && (
        <Sheet
          title="Confirm action"
          close={() => setSignOut(false)}
          footer={
            <>
              <Button title="Cancel" onPress={() => setSignOut(false)} />
              <Button
                title="Confirm"
                onPress={() => {
                  setSignOut(false);
                  void authenticate(true);
                }}
              />
            </>
          }
        >
          <Text style={s.text}>Sign out of this device?</Text>
        </Sheet>
      )}
    </SafeAreaView>
  );
}


function WorkspaceBody(props: React.ComponentProps<typeof ScrollView>) {
  return <ScrollView {...props} contentContainerStyle={[props.contentContainerStyle, useBarPadding()]} {...useWorkspaceScroll()} />;
}
