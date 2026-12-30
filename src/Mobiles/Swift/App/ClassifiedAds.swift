import SwiftUI
import AppAuth

@main
struct ClassifiedAdsApp: App {
    @UIApplicationDelegateAdaptor(Services.self) var services
    @StateObject var session = Session()
    @AppStorage("theme") var theme = 0
    @Environment(\.scenePhase) var phase

    var body: some Scene {
        WindowGroup {
            VStack(spacing: 0) {
                HStack {
                    Text("CLASSIFIED ADS (Swift)").font(.headline)
                    Spacer()
                    Button {
                        theme = (theme + 1) % 3
                    } label: {
                        Image(systemName: ["circle.lefthalf.filled", "sun.max", "moon"][theme])
                            .frame(width: 44, height: 44)
                    }.accessibilityLabel("Change theme")
                }.padding(.horizontal)
                    .opacity(session.scrolling ? 0 : 1)
                    .allowsHitTesting(!session.scrolling)
                Divider()
                if session.auth != nil && !session.locked {
                    Workspace().id(session.identity)
                } else {
                    VStack(spacing: 20) {
                        Text("Your workspace, anywhere.").font(.title2.bold())
                        if session.locked {
                            Button("Unlock with biometrics") {
                                session.perform { try await session.unlock() }
                            }
                        }
                        Button {
                            session.login()
                        } label: {
                            Label("Sign in", systemImage: "arrow.up.right.square").frame(maxWidth: .infinity)
                        }.buttonStyle(.borderedProminent).controlSize(.large).disabled(session.busy)
                        if session.busy {
                            ProgressView()
                        }
                        Spacer()
                    }.padding(24)
                }
            }
            .environmentObject(session)
            .onOpenURL { session.resume($0) }
            .tint(.indigo)
            .preferredColorScheme(theme == 0 ? nil : theme == 1 ? .light : .dark)
            .onChange(of: phase) { _, next in
                if next == .background && UserDefaults.standard.bool(forKey: "biometric") {
                    session.reset()
                    session.locked = true
                }
            }
            .alert("Session expired", isPresented: $session.expired) {
                Button("Sign in") { session.login() }
                Button("Cancel", role: .cancel) {}
            }
            .alert("Classified Ads", isPresented: Binding(get: { session.error != nil }, set: { _ in session.error = nil })) {
                Button("Close") {}
            } message: {
                Text(session.error ?? "")
            }
        }
    }
}

struct Workspace: View {
    @EnvironmentObject var session: Session
    @State var menu = false
    @State var confirm = false
    @AppStorage("biometric") var biometric = false

    var body: some View {
        VStack(spacing: 0) {
            NavigationStack {
                switch session.section {
                case "Admin":
                    Admin()
                case "Notifications":
                    Inbox()
                case "Home":
                    ScrollView {
                        VStack(alignment: .leading, spacing: 16) {
                            Text("Welcome to Classified Ads").font(.title2.bold())
                            TimelineView(.periodic(from: .now, by: 1)) { context in
                                Text("Swift · " + context.date.formatted(date: .numeric, time: .standard)).foregroundStyle(.secondary)
                            }
                            Text("Developed by Phong Nguyen · @phongnguyend")
                            Link("Practical.CleanArchitecture", destination: URL(string: "https://github.com/phongnguyend/Practical.CleanArchitecture")!)
                            Divider()
                            Toggle("Biometric login", isOn: Binding(get: { biometric }, set: { on in
                                if on {
                                    session.perform { try await session.unlock(enable: true) }
                                } else {
                                    biometric = false
                                }
                            }))
                        }.padding().background(.background, in: RoundedRectangle(cornerRadius: 18)).padding()
                    }.background(Color(uiColor: .systemGroupedBackground))
                default:
                    if let resource = Resource(rawValue: session.section) {
                        Records(resource: resource)
                    }
                }
            }.id(session.section)
                .simultaneousGesture(DragGesture(minimumDistance: 14).onChanged { action in
                    if abs(action.translation.height) > abs(action.translation.width) {
                        session.scrolled()
                    }
                })
            Divider()
            HStack(spacing: 0) {
                ForEach(["Home", "Admin", "Notifications", "Menu"], id: \.self) { name in
                    Button {
                        if name == "Menu" {
                            menu = true
                        } else {
                            session.section = name
                        }
                    } label: {
                        VStack {
                            Image(systemName: ["Home":"house","Admin":"gearshape","Notifications":"bell"][name] ?? "line.3.horizontal")
                                .font(.title3)
                                .overlay(alignment: .topTrailing) {
                                    if name == "Notifications" && session.unread > 0 {
                                        Text(String(session.unread)).font(.caption2.bold()).foregroundStyle(.white)
                                            .padding(4).background(.red, in: Capsule()).offset(x: 14, y: -7)
                                    }
                                }
                            Text(name).font(.caption.bold()).lineLimit(1).minimumScaleFactor(0.7)
                        }.frame(maxWidth: .infinity).padding(.vertical, 10)
                            .foregroundStyle(session.section == name ? Color.indigo : .primary)
                    }.accessibilityLabel(name)
                }
            }
            .opacity(session.scrolling ? 0 : 1)
            .allowsHitTesting(!session.scrolling)
        }
        .accessibilityHidden(menu)
        .overlay {
            if menu {
                HStack(spacing: 0) {
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            Text("Menu").font(.title2.bold())
                            Spacer()
                            Button("Close menu", systemImage: "xmark") { menu = false }.labelStyle(.iconOnly)
                        }
                        ScrollView {
                            ForEach(Resource.allCases.filter { $0 != .entries && session.permissions.contains($0.permission) }, id: \.self) { item in
                                Button {
                                    session.section = item.rawValue
                                    menu = false
                                } label: {
                                    Label(item.rawValue, systemImage: item.icon).frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 12)
                                }
                            }
                        }
                        Button("Sign out", systemImage: "rectangle.portrait.and.arrow.right", role: .destructive) {
                            confirm = true
                        }.buttonStyle(.bordered)
                    }.padding().frame(maxWidth: 310).background(.background)
                    Color.black.opacity(0.25).onTapGesture { menu = false }
                }
            }
        }
        .alert("Sign out?", isPresented: $confirm) {
            Button("Cancel", role: .cancel) {}
            Button("Confirm", role: .destructive) {
                Task { await session.logout() }
            }
        }
        .overlay(alignment: .top) {
            if let toast = session.toast {
                Text(toast).padding().background(.regularMaterial, in: RoundedRectangle(cornerRadius: 14))
                    .task(id: toast) {
                        try? await Task.sleep(for: .seconds(4))
                        if !Task.isCancelled {
                            session.toast = nil
                        }
                    }
            }
        }
        .task { await session.register() }
        .task { await session.listen() }
        .task {
            while !Task.isCancelled {
                session.refreshCount(timer: true)
                try? await Task.sleep(for: Session.interval)
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .pushOpen)) { _ in session.openPush() }
        .onReceive(NotificationCenter.default.publisher(for: .pushToken)) { _ in session.syncPush() }
    }
}
