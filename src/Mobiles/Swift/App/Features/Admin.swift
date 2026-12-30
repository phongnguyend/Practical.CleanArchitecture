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
    let tools = ["Notifications", "Calendar", "Contacts", "Location", "Media", "Crashlytics", "Sentry"]
    let icons = ["bell", "calendar", "person.crop.rectangle", "location", "camera", "ladybug", "waveform.path.ecg"]
    var current: String { route.last ?? "Admin" }

    var body: some View {
        ScrollViewReader { reader in
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    HStack {
                        if !route.isEmpty {
                            Button("Back to " + (route.dropLast().last ?? "Admin"), systemImage: "arrow.left") {
                                route.removeLast()
                            }.labelStyle(.iconOnly).buttonStyle(.bordered)
                        }
                        Text(current).font(.title2.bold())
                        Spacer()
                    }.id("top")
                    Divider()
                    switch current {
                    case "Admin":
                        link("Playgrounds", "square.grid.2x2")
                        link("Diagnostics", "stethoscope")
                    case "Playgrounds":
                        ForEach(tools.indices, id: \.self) { index in
                            link(tools[index], icons[index])
                        }
                    case "Notifications":
                        ForEach(Channel.allCases, id: \.self) { channel in
                            link(channel.rawValue, channel == .email ? "envelope" : "bubble.left")
                        }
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

    func link(_ name: String, _ icon: String) -> some View {
        Button {
            route.append(name)
        } label: {
            HStack {
                Label(name, systemImage: icon).font(.headline)
                Spacer()
                Image(systemName: "chevron.right").foregroundStyle(.secondary)
            }.padding().background(.background, in: RoundedRectangle(cornerRadius: 14))
        }.accessibilityLabel(name)
    }
}

struct Diagnostics: View {
    @EnvironmentObject var session: Session
    var body: some View {
        Group {
            Text("Notification refresh").font(.headline)
            Text("Last refresh status")
            Text(session.refreshStatus).foregroundStyle(.secondary)
            time("Last refresh started", session.started)
            time("Last refresh finished", session.finished)
            Divider()
            Text("SignalR").font(.headline)
            Text(session.connection)
            Divider()
            Text("Authentication").font(.headline)
            let token = session.auth?.lastTokenResponse
            time("Access token issued", issued(token?.accessToken))
            time("Access token expires", token?.accessTokenExpirationDate)
            Text("Refresh token status")
            Text(session.auth?.refreshToken == nil ? "Unavailable" : "Available")
            Button("Reauthenticate") { session.login() }.buttonStyle(.borderedProminent)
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
        Text(title)
        if let date {
            TimelineView(.periodic(from: .now, by: 1)) { tick in
                Text(RelativeDateTimeFormatter().localizedString(for: date, relativeTo: tick.date)).foregroundStyle(.secondary)
            }
            Text(date.formatted()).font(.caption)
        } else {
            Text("Unavailable")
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
        Button(sentry ? "Record non-fatal test event" : "Record non-fatal test report") {
            let error = Problem("Classified Ads Swift test event")
            if sentry {
                SentrySDK.capture(error: error)
            } else {
                Crashlytics.crashlytics().record(error: error)
            }
            status = "Recorded"
        }.buttonStyle(.borderedProminent).disabled(!enabled)
        Button("Trigger test crash", role: .destructive) { confirm = true }
            .buttonStyle(.bordered).disabled(!enabled)
            .alert("Crash this app now?", isPresented: $confirm) {
                Button("Cancel", role: .cancel) {}
                Button("Confirm crash", role: .destructive) {
                    fatalError("Classified Ads Swift test crash")
                }
            }
        Text(enabled ? status : "Not configured for this build.")
    }
}
