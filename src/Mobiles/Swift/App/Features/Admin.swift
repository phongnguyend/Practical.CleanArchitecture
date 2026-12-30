import SwiftUI
import AppAuth
import FirebaseCore
import FirebaseCrashlytics
import Sentry

enum Channel: String, CaseIterable {
    case web = "Web Push", mobile = "Mobile Push", inbox = "In-App", email = "Email", sms = "SMS"
    var personal: Bool { self != .email && self != .sms }
    var path: String {
        let key = rawValue.lowercased().filter { $0.isLetter }
        return self == .mobile ? "notifications/playground" : "notifications/playgrounds/" + key
    }
}

struct Admin: View {
    @State private var route: [String] = []
    var current: String { route.last ?? "Admin" }

    var body: some View {
        ScrollViewReader { reader in
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    HStack {
                        if !route.isEmpty {
                            Button("Back to " + (route.dropLast().last ?? "Admin"), systemImage: "arrow.left") {
                                route.removeLast()
                            }.labelStyle(.iconOnly).buttonStyle(WorkspaceButtonStyle(iconOnly: true))
                        }
                        Text(current).font(.title2.bold()).accessibilityAddTraits(.isHeader)
                        Spacer()
                    }.id("top")
                    switch current {
                    case "Admin":
                        link("Playgrounds", "square.grid.2x2")
                        link("Diagnostics", "stethoscope")
                    case "Playgrounds":
                        link("Notifications", "bell")
                        heading("Device tools")
                        link("Calendar", "calendar")
                        link("Contacts", "person.crop.rectangle")
                        link("Media", "camera")
                        link("Location", "location")
                        heading("Error reporting")
                        link("Crashlytics", "ladybug")
                        link("Sentry", "waveform.path.ecg")
                    case "Notifications":
                        Text("Choose a channel to compose a message and review its history.")
                            .foregroundStyle(.secondary)
                        heading("Push notifications")
                        link(Channel.web.rawValue, "globe")
                        link(Channel.mobile.rawValue, "iphone")
                        heading("Messages")
                        link(Channel.inbox.rawValue, "tray")
                        link(Channel.email.rawValue, "envelope")
                        link(Channel.sms.rawValue, "bubble.left")
                    case "Diagnostics":
                        Diagnostics()
                    case "Sentry", "Crashlytics":
                        Reports(sentry: current == "Sentry")
                    case "Media":
                        Media(openSignature: { route.append("Draw signature") })
                    case "Draw signature":
                        Signature()
                    case "Location":
                        LocationView()
                    case "Calendar":
                        CalendarView()
                    case "Contacts":
                        ContactsView()
                    default:
                        if let channel = Channel(rawValue: current) {
                            Composer(channel: channel)
                        }
                    }
                }.padding()
            }.onChange(of: route) { reader.scrollTo("top", anchor: .top) }
        }.background(Color(uiColor: .systemGroupedBackground))
    }

    private func heading(_ title: String) -> some View {
        Text(title).font(.headline).padding(.top, 4).accessibilityAddTraits(.isHeader)
    }

    private func link(_ name: String, _ icon: String) -> some View {
        Button(name, systemImage: icon) {
            route.append(name)
        }.buttonStyle(WorkspaceButtonStyle())
    }
}

private extension View {
    func diagnosticCard() -> some View {
        frame(maxWidth: .infinity, alignment: .leading)
            .padding()
            .background(Color(uiColor: .secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 14))
    }
}

struct Diagnostics: View {
    @EnvironmentObject var session: Session
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Label("Notification refresh", systemImage: "bell").font(.headline)
            status("Last refresh status", session.refreshStatus)
            time("Last refresh started", session.started)
            time("Last refresh finished", session.finished)
        }.diagnosticCard()
        VStack(alignment: .leading, spacing: 12) {
            Label("SignalR", systemImage: "antenna.radiowaves.left.and.right").font(.headline)
            status("Connection status", session.connection)
        }.diagnosticCard()
        VStack(alignment: .leading, spacing: 12) {
            Label("Authentication", systemImage: "lock.shield").font(.headline)
            let token = session.auth?.lastTokenResponse
            time("Access token issued", issued(token?.accessToken))
            time("Access token expires", token?.accessTokenExpirationDate)
            status("Refresh token status", session.auth?.refreshToken == nil ? "Not issued" : "Available")
            Button("Reauthenticate", systemImage: "arrow.up.right.square") {
                session.login()
            }.buttonStyle(WorkspaceButtonStyle(prominent: true))
        }.diagnosticCard()
    }

    private func status(_ title: String, _ value: String) -> some View {
        HStack {
            Text(title)
            Spacer()
            Text(value).font(.subheadline.weight(.semibold)).foregroundStyle(.secondary)
        }
    }

    func issued(_ jwt: String?) -> Date? {
        guard let parts = jwt?.split(separator: "."), parts.count == 3 else {
            return nil
        }
        var text = String(parts[1]).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        text += String(repeating: "=", count: (4 - text.count % 4) % 4)
        guard let data = Data(base64Encoded: text), let claims = try? JSONSerialization.jsonObject(with: data) as? Row,
              let seconds = claims["iat"] as? Double else {
            return nil
        }
        return Date(timeIntervalSince1970: seconds)
    }

    @ViewBuilder func time(_ title: String, _ date: Date?) -> some View {
        if let date {
            TimelineView(.periodic(from: .now, by: 1)) { tick in
                status(title, RelativeDateTimeFormatter().localizedString(for: date, relativeTo: tick.date))
            }
            Text(date.formatted()).font(.caption).foregroundStyle(.secondary)
        } else {
            status(title, "Unavailable")
        }
    }
}

struct Reports: View {
    let sentry: Bool
    @State private var confirm = false
    @State private var status = ""
    var enabled: Bool {
        sentry ? Services.config("sentry.config")["SENTRY_ENABLED"] as? Bool == true : FirebaseApp.app() != nil
    }
    var body: some View {
        Button(sentry ? "Record non-fatal test event" : "Record non-fatal test report", systemImage: "doc.text") {
            let error = Problem("Classified Ads Swift test event")
            if sentry {
                SentrySDK.capture(error: error)
            } else {
                Crashlytics.crashlytics().record(error: error)
            }
            status = "Recorded"
        }.buttonStyle(WorkspaceButtonStyle(prominent: true)).disabled(!enabled)
        Button(role: .destructive) {
            confirm = true
        } label: {
            Label("Trigger test crash", systemImage: "exclamationmark.triangle")
        }.buttonStyle(WorkspaceButtonStyle()).disabled(!enabled)
            .alert("Crash this app now?", isPresented: $confirm) {
                Button("Cancel", role: .cancel) {}
                Button("Confirm crash", role: .destructive) {
                    fatalError("Classified Ads Swift test crash")
                }
            }
        if !enabled {
            Label("Not configured for this build.", systemImage: "info.circle").foregroundStyle(.secondary)
        } else if !status.isEmpty {
            Label(status, systemImage: "checkmark.circle")
        }
    }
}
