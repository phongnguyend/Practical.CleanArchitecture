import { beforeEach, expect, jest, test } from "@jest/globals";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { router } from "expo-router";
import { PermissionKeys } from "../src/core/auth/permissionKeys";
import { onSessionExpired } from "../src/core/auth/session";
import { api as networkApi } from "../src/core/network/api";
import { api, login, logout, notifications, upload } from "../src/core/services";
import App from "../src/features/workspace/WorkspaceScreen";

jest.mock("../src/core/diagnostics/crashlytics", () => ({
  crashlyticsAvailable: () => false,
}));

jest.mock("../src/core/diagnostics/sentry", () => ({
  sentryAvailable: () => false,
}));

jest.mock("../src/core/notifications/push", () => ({
  initializePush: jest.fn(async () => {}),
  syncPush: jest.fn(async () => {}),
  consumePush: jest.fn(async () => null),
  pushConfigured: () => false,
}));

jest.mock("../src/core/network/api", () => ({
  api: jest.fn(),
}));

jest.mock("../src/core/auth/session", () => ({
  onSessionExpired: jest.fn(() => jest.fn()),
  sessionUnlocked: () => true,
  biometricEnabled: () => false,
  biometricAvailable: () => false,
  lockSession: jest.fn(() => false),
  enableBiometrics: jest.fn(),
  disableBiometrics: jest.fn(),
  unlockSession: jest.fn(),
}));
let mockSection = "products";
let mockAdminPage: string | undefined;
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ section: mockSection, adminPage: mockAdminPage }),
  router: { setParams: jest.fn() },
}));
jest.mock("react-native-safe-area-context", () => {
  const { View } = require("react-native");
  return { SafeAreaProvider: View, SafeAreaView: View };
});
jest.mock("@react-native-community/datetimepicker", () => "DateTimePicker");
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => "9feeaa89-4604-4efa-8eaa-4100ab5b43e4"),
  setItemAsync: jest.fn(async () => {}),
}));
jest.mock("expo-clipboard", () => ({
  setStringAsync: jest.fn(async () => {}),
}));
jest.mock("../src/core/services", () => ({
  readTheme: jest.fn(async () => "system"),
  saveTheme: jest.fn(async () => {}),
  restore: jest.fn(async () => true),
  login: jest.fn(),
  logout: jest.fn(),
  notifications: jest.fn(() => () => {}),
  api: jest.fn(),
  download: jest.fn(),
  upload: jest.fn(async () => []),
  pickFile: jest.fn(async () => ({
    name: "records.csv",
    uri: "file:///records.csv",
    size: 12,
  })),
}));
const product = {
  id: "p1",
  name: "Sample product",
  code: "abc",
  description: "Sample description",
  price: 12,
  starRating: 3,
};
const user = { id: "u1", userName: "tester", email: "test@example.com" };
const file = {
  id: "f1",
  name: "Report",
  fileName: "report.pdf",
  description: "Quarterly report",
  size: 1024,
  encrypted: true,
  uploadedTime: "2026-01-01T00:00:00Z",
};
beforeEach(() => {
  mockSection = "products";
  mockAdminPage = undefined;
  jest.mocked(networkApi).mockImplementation(async (path) => {
    if (path === "me/permissions") {
      return Object.values(PermissionKeys).map((key) => ({ key }));
    }
    return { items: [], total: 0, allowTestMessages: false };
  });
  jest.mocked(api).mockImplementation(async (path, method) => {
    if (method && method !== "GET") return null;
    if (path.endsWith("/auditlogs"))
      return [
        {
          id: "a1",
          createdDateTime: "2026-01-01T00:00:00Z",
          userName: "admin",
          action: "Updated",
          data: { name: "Changed product" },
          highLight: { name: true },
        },
      ];
    if (path === "products") return [product];
    if (path === "users") return [user];
    if (path === "files") return [file];
    if (path === "roles")
      return [{ id: "r1", name: "Reader", normalizedName: "READER" }];
    if (path === "configurationgroups") {
      return [{ id: "g1", name: "Default" }];
    }
    if (path === "configurationgroups/g1/entries") {
      return [
        {
          id: "c1",
          groupId: "g1",
          key: "Secret setting",
          value: "hidden-secret",
          description: "Example",
          isSensitive: true,
        },
      ];
    }
    if (path.startsWith("configurationgroups/g1/entries/")) {
      return {
        id: "c1",
        groupId: "g1",
        key: "Secret setting",
        value: "hidden-secret",
        description: "Example",
        isSensitive: true,
      };
    }
    if (path.startsWith("files/")) return file;
    return path.startsWith("users/") ? user : product;
  });
});

test("A signed-in installation registers independently of push", async () => {
  jest.mocked(networkApi).mockClear();
  await render(<App />);
  await waitFor(() => {
    expect(networkApi).toHaveBeenCalledWith("me/devices", "POST", expect.objectContaining({
      deviceIdentifier: "9feeaa89-4604-4efa-8eaa-4100ab5b43e4",
      applicationName: "React Native",
      deviceType: "Mobile",
    }));
  });
});

test("Products stay protected when no permissions are granted", async () => {
  jest.mocked(networkApi).mockResolvedValue([]);
  await render(<App />);
  await screen.findByText("You do not have permission to view this section.");
  expect(screen.queryByText(product.name)).toBeNull();
});

test("Session expiry can be dismissed or resolved with direct sign-in", async () => {
  mockSection = "home";
  await render(<App />);
  await screen.findByRole("button", { name: "Home" });
  const expire = jest.mocked(onSessionExpired).mock.calls.at(-1)![0];
  await act(async () => {
    expire();
    expire();
  });
  expect(screen.getAllByText("Session expired")).toHaveLength(1);
  await fireEvent.press(screen.getByText("Cancel"));
  expect(screen.queryByText("Session expired")).toBeNull();
  expect(login).not.toHaveBeenCalled();

  await act(async () => {
    expire();
  });
  await fireEvent.press(screen.getByText("Sign in"));
  expect(login).toHaveBeenCalledTimes(1);
  expect(logout).not.toHaveBeenCalled();
  expect(screen.queryByText("Session expired")).toBeNull();
  expect(screen.getByRole("button", { name: "Home" })).toBeTruthy();
});

test("Footer provides quick access to Home, Admin, Notifications and Menu", async () => {
  mockSection = "home";
  await render(<App />);
  await waitFor(() => expect(screen.getAllByRole("button", { name: "Notifications" })).toHaveLength(1));
  expect(screen.queryByRole("tab", { name: "Notifications" })).toBeNull();
  for (const label of ["Home", "Admin", "Notifications", "Menu"]) {
    expect(screen.getByText(label)).toBeTruthy();
  }
  expect(screen.getByRole("button", { name: "Home" }).props.accessibilityState.selected).toBe(true);
});

test("Web Push keeps Back available as the workspace bars hide and return", async () => {
  mockSection = "admin";
  mockAdminPage = "webpush";
  jest.useFakeTimers();
  try {
    await render(<App />);
    await screen.findByText("Recent messages");
    const top = screen.getByTestId("workspace-header");
    const bottom = screen.getByTestId("workspace-footer");
    expect(top).toHaveStyle({ position: "absolute", top: 0 });
    expect(bottom).toHaveStyle({ position: "absolute", bottom: 0 });
    await fireEvent(top, "layout", { nativeEvent: { layout: { height: 62 } } });
    await fireEvent(bottom, "layout", { nativeEvent: { layout: { height: 65 } } });
    const body = screen.getByTestId("workspace-body");
    const padding = { paddingTop: 78, paddingBottom: 97 };
    expect(body.props.contentContainerStyle).toMatchObject(padding);
    const header = "CLASSIFIED ADS (React Native)";
    expect(screen.getByText(header)).toBeTruthy();
    await fireEvent(body, "scrollBeginDrag");
    await fireEvent.scroll(body, {
      nativeEvent: {
        contentOffset: { y: 100 },
        contentSize: { height: 980 },
        layoutMeasurement: { height: 640 },
      },
    });
    await fireEvent(body, "scrollEndDrag");
    expect(body.props.contentContainerStyle).toMatchObject(padding);
    expect(screen.queryByText(header)).toBeNull();
    expect(screen.queryByRole("button", { name: "Home" })).toBeNull();
    expect(screen.getByRole("button", { name: "Back to Notifications" })).toBeEnabled();
    await act(async () => {
      jest.advanceTimersByTime(1200);
    });
    expect(screen.getByText(header)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Home" })).toBeEnabled();
    await fireEvent.press(screen.getByRole("button", { name: "Back to Notifications" }));
    expect(router.setParams).toHaveBeenCalledWith({ adminPage: "notification" });
  } finally {
    jest.useRealTimers();
  }
});

test("Notifications remains a valid route without a navigation tab", async () => {
  mockSection = "notifications";
  await render(<App />);
  await screen.findByRole("button", { name: "Refresh inbox" });
  expect(screen.queryByText("Live messages appear here while the app is active.")).toBeNull();
  const receive = jest.mocked(notifications).mock.calls.at(-1)![0];
  await act(async () => {
    receive("Transient notice");
  });
  expect(screen.getByRole("alert")).toHaveTextContent("Transient notice");
  expect(screen.getAllByText("Transient notice")).toHaveLength(1);
  expect(screen.queryByRole("tab", { name: "Notifications" })).toBeNull();
});

test("Users shows one required message and clears it on cancel", async () => {
  mockSection = "users";
  await render(<App />);
  await screen.findByText("tester");
  expect(screen.getByLabelText("Search records")).toBeTruthy();
  await fireEvent.press(screen.getByText("Add new"));
  await fireEvent.press(screen.getByText("Save"));
  await screen.findByText("Username is required.");
  await fireEvent.press(screen.getByText("Cancel"));
  expect(screen.queryByText("Username is required.")).toBeNull();
  expect(screen.getByText("tester")).toBeTruthy();
});

test("Role form validates before posting its own payload", async () => {
  mockSection = "roles";
  await render(<App />);
  await screen.findByText("Reader");
  await fireEvent.press(screen.getByText("Add new"));
  await fireEvent.press(screen.getByText("Save"));
  await screen.findAllByText("Name is required.");
  expect(
    jest.mocked(api).mock.calls.some(([, method]) => method === "POST"),
  ).toBe(false);
  await fireEvent.changeText(screen.getByLabelText("Name"), "Editor");
  await fireEvent.press(screen.getByText("Save"));
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith("roles", "POST", { name: "Editor" }),
  );
});

test("Configuration details hide secrets and edits preserve exact values", async () => {
  mockSection = "configurationgroups";
  await render(<App />);
  await screen.findByText("Default");
  await fireEvent.press(screen.getByText("View entries"));
  await screen.findByText("Secret setting");
  expect(screen.queryByText("hidden-secret")).toBeNull();
  await fireEvent.press(screen.getByText("Edit"));
  const input = await screen.findByLabelText("Value");
  expect(input.props.secureTextEntry).toBe(true);
  await fireEvent.changeText(input, "  exact value  ");
  await fireEvent.press(screen.getByText("Save"));
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith(
      "configurationgroups/g1/entries/c1",
      "PUT",
      expect.objectContaining({ value: "  exact value  ", isSensitive: true }),
    ),
  );
});

test("Discard confirmation protects edited product data", async () => {
  await render(<App />);
  await screen.findByText("Sample product");
  await fireEvent.press(screen.getByText("Add new"));
  await fireEvent.changeText(screen.getByLabelText("Name"), "Unsaved product");
  await fireEvent.press(screen.getByText("Cancel"));
  await screen.findByText("Discard unsaved changes?");
  await fireEvent.press(screen.getAllByText("Cancel").at(-1)!);
  expect(screen.getByLabelText("Name").props.value).toBe("Unsaved product");
  await fireEvent.press(screen.getByText("Cancel"));
  await fireEvent.press(screen.getByText("Confirm"));
  expect(screen.queryByLabelText("Name")).toBeNull();
});
test("Changing sections loads the new resource and file edits preserve read-only fields", async () => {
  const app = await render(<App />);
  await screen.findByText("Sample product");
  mockSection = "files";
  await app.rerender(<App />);
  await screen.findByText("report.pdf");
  expect(screen.queryByText("Sample product")).toBeNull();
  await fireEvent.press(screen.getByText("Edit"));
  await waitFor(() =>
    expect(screen.getByLabelText("File name").props.editable).toBe(false),
  );
  expect(screen.getByLabelText("Encrypted").props.disabled).toBe(true);
});
test("Cancelling an unchanged editor returns directly to the list", async () => {
  await render(<App />);
  await screen.findByText("Sample product");
  await fireEvent.press(screen.getByText("Add new"));
  await fireEvent.press(screen.getByText("Cancel"));
  expect(screen.queryByText("Discard unsaved changes?")).toBeNull();
  expect(screen.queryByText("Save")).toBeNull();
});
test("Active navigation keeps records and details/history are readable", async () => {
  await render(<App />);
  await screen.findByText("Sample product");
  await fireEvent.press(screen.getByLabelText("Open menu"));
  await fireEvent.press(screen.getByRole("button", { name: "Products" }));
  expect(screen.queryByLabelText("Close menu")).toBeNull();
  expect(router.setParams).not.toHaveBeenCalled();
  expect(screen.getByText("Sample product")).toBeTruthy();
  await fireEvent.press(screen.getByText("View"));
  await screen.findByText("Name");
  expect(screen.getAllByText("Code").length).toBeGreaterThan(0);
  await fireEvent.press(screen.getByText("Back"));
  await fireEvent.press(screen.getByText("History"));
  await screen.findByText("Name · Changed");
  expect(screen.getByText("Changed product")).toBeTruthy();
});
test("Password changes require confirmation and preserve exact characters", async () => {
  mockSection = "users";
  await render(<App />);
  await screen.findByText("tester");
  await fireEvent.press(screen.getByText("Set password"));
  await fireEvent.changeText(screen.getByLabelText("New password"), " secret ");
  await fireEvent.changeText(
    screen.getByLabelText("Confirm password"),
    "different",
  );
  await fireEvent.press(screen.getByText("Save"));
  await waitFor(() =>
    expect(
      screen.getAllByText("Passwords do not match.").length,
    ).toBeGreaterThan(0),
  );
  expect(
    jest.mocked(api).mock.calls.some(([, method]) => method === "PUT"),
  ).toBe(false);
  await fireEvent.changeText(
    screen.getByLabelText("Confirm password"),
    " secret ",
  );
  await fireEvent.press(screen.getByText("Save"));
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith("users/u1/password", "PUT", {
      id: "u1",
      password: " secret ",
    }),
  );
});
test("Selecting an import file does not upload until confirmed", async () => {
  await render(<App />);
  await screen.findByText("Sample product");
  await fireEvent.press(screen.getByText("Import"));
  await fireEvent.press(screen.getByText("Choose file"));
  await screen.findByText("records.csv");
  expect(upload).not.toHaveBeenCalled();
  await fireEvent.press(screen.getAllByText("Import").at(-1)!);
  await waitFor(() =>
    expect(upload).toHaveBeenCalledWith(
      "products/importcsv",
      expect.objectContaining({ name: "records.csv" }),
    ),
  );
});
