import FirebaseCore
import FirebaseMessaging
import FirebaseCrashlytics
import Sentry
import UIKit
import UserNotifications

extension Notification.Name {
    static let pushOpen = Notification.Name("classifiedads.push.open")
    static let pushToken = Notification.Name("classifiedads.push.token")
}

final class Services: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate, MessagingDelegate {
    static func config(_ file: String) -> Row {
        guard let url = Bundle.main.url(forResource: file, withExtension: "json"),
              let bytes = try? Data(contentsOf: url),
              let result = try? JSONSerialization.jsonObject(with: bytes) as? Row else {
            return [:]
        }
        return result
    }

    static var pushAvailable: Bool {
        config("push")["enabled"] as? Bool == true && FirebaseApp.app() != nil
    }

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        let options = Self.config("sentry.config")
        if options["SENTRY_ENABLED"] as? Bool == true && !options.string("SENTRY_DSN").isEmpty {
            SentrySDK.start { config in
                config.dsn = options.string("SENTRY_DSN")
                config.environment = options.string("SENTRY_ENVIRONMENT")
                if !options.string("SENTRY_RELEASE").isEmpty {
                    config.releaseName = options.string("SENTRY_RELEASE")
                }
            }
        }
        if Bundle.main.url(forResource: "GoogleService-Info", withExtension: "plist") != nil {
            FirebaseApp.configure()
            if Self.pushAvailable {
                Messaging.messaging().delegate = self
                UNUserNotificationCenter.current().delegate = self
                if UserDefaults.standard.bool(forKey: "push") {
                    application.registerForRemoteNotifications()
                }
            }
        }
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        Messaging.messaging().apnsToken = deviceToken
        NotificationCenter.default.post(name: .pushToken, object: nil)
    }

    func messaging(_ messaging: Messaging, didReceiveRegistrationToken fcmToken: String?) {
        NotificationCenter.default.post(name: .pushToken, object: nil)
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .sound, .list]
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        let defaults = UserDefaults.standard
        defaults.set(true, forKey: "openInbox")
        defaults.set(response.notification.request.content.userInfo["deliveryId"] as? String, forKey: "delivery")
        NotificationCenter.default.post(name: .pushOpen, object: nil)
    }
}

extension Session {
    func register() async {
        let defaults = UserDefaults.standard
        let identifier = defaults.string(forKey: "installation") ?? UUID().uuidString
        defaults.set(identifier, forKey: "installation")
        openPush()
        do {
            let grants = try await request("me/permissions")
            permissions = Set(grants.rows().map { $0.string("key") })
            try await request("me/devices", "POST", [
                "deviceIdentifier": identifier, "deviceType": "Mobile", "applicationName": "Swift",
                "operatingSystem": "ios", "deviceName": "Swift on iOS"
            ])
        } catch {
            if !Task.isCancelled {
                self.error = error.localizedDescription
            }
        }
        syncPush()
    }

    func openPush() {
        let defaults = UserDefaults.standard
        guard defaults.bool(forKey: "openInbox") else {
            return
        }
        section = "Notifications"
        defaults.removeObject(forKey: "openInbox")
        if let delivery = UUID(uuidString: defaults.string(forKey: "delivery") ?? "") {
            perform {
                try await self.request("notifications/mobilepush/deliveries/\(delivery.uuidString)/opened", "PUT")
            }
        }
    }

    func enablePush() async throws {
        guard Services.pushAvailable, try await request("notifications/status")["enabled"] as? Bool == true else {
            throw Problem("Push notifications are not configured.")
        }
        guard try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) else {
            throw Problem("Allow notifications in Settings.")
        }
        UserDefaults.standard.set(true, forKey: "push")
        Messaging.messaging().isAutoInitEnabled = true
        UIApplication.shared.registerForRemoteNotifications()
    }

    func syncPush() {
        let defaults = UserDefaults.standard
        guard !syncingPush, auth != nil, Services.pushAvailable, defaults.bool(forKey: "push"), Messaging.messaging().apnsToken != nil else {
            return
        }
        syncingPush = true
        perform {
            defer { self.syncingPush = false }
            let token = try await Messaging.messaging().token()
            guard defaults.bool(forKey: "push") else {
                return
            }
            var payload: Row = ["app": "Swift", "platform": "ios", "token": token]
            payload["id"] = defaults.string(forKey: "registration")
            let reply = try await self.request("notifications/devices", "POST", payload)
            defaults.set(reply.string("id"), forKey: "registration")
        }
    }

    func disablePush() async throws {
        let defaults = UserDefaults.standard
        if let id = defaults.string(forKey: "registration") {
            try await request("notifications/devices/" + id, "DELETE")
            defaults.removeObject(forKey: "registration")
        }
        if Services.pushAvailable && defaults.bool(forKey: "push") {
            defaults.set(false, forKey: "push")
            UIApplication.shared.unregisterForRemoteNotifications()
            Messaging.messaging().isAutoInitEnabled = false
            try await Messaging.messaging().deleteToken()
        }
    }

    // Connect directly to the SignalR WebSocket transport using its JSON protocol.
    func listen() async {
        while !Task.isCancelled {
            connection = "Connecting"
            do {
                var request = URLRequest(url: URL(string: "wss://localhost:44312/hubs/notification")!)
                request.setValue("Bearer " + (try await token()), forHTTPHeaderField: "Authorization")
                let socket = URLSession.shared.webSocketTask(with: request)
                socket.resume()
                defer { socket.cancel(with: .goingAway, reason: nil) }
                try await withTaskCancellationHandler {
                    try await socket.send(.string("{\"protocol\":\"json\",\"version\":1}\u{1e}"))
                    let ping = Task {
                        while !Task.isCancelled {
                            try await Task.sleep(for: .seconds(15))
                            try await socket.send(.string("{\"type\":6}\u{1e}"))
                        }
                    }
                    defer { ping.cancel() }
                    while !Task.isCancelled {
                        let frame = try await socket.receive()
                        guard case let .string(text) = frame else {
                            continue
                        }
                        for part in text.split(separator: "\u{1e}") {
                            let event = try JSONSerialization.jsonObject(with: Data(part.utf8)) as? Row ?? [:]
                            if event["error"] != nil || event["type"] as? Int == 7 {
                                throw Problem("SignalR disconnected")
                            }
                            connection = "Connected"
                            if event.string("target") == "ReceiveMessage" {
                                toast = (event["arguments"] as? [String])?.first ?? "New notification"
                                refreshCount()
                            }
                        }
                    }
                } onCancel: {
                    socket.cancel(with: .goingAway, reason: nil)
                }
            } catch {
                connection = "Disconnected"
                try? await Task.sleep(for: .seconds(5))
            }
        }
    }
}
