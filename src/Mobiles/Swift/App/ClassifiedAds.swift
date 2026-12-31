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
                        Image(systemName: ["desktopcomputer", "sun.max", "moon"][theme])
                    }.buttonStyle(WorkspaceButtonStyle(iconOnly: true))
                        .accessibilityLabel("Change theme")
                }.padding(.horizontal).padding(.vertical, 6)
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
                        }.buttonStyle(WorkspaceButtonStyle(prominent: true)).disabled(session.busy)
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

struct WorkspaceButtonStyle: ButtonStyle {
    var iconOnly = false
    var tile = false
    var prominent = false
    @Environment(\.isEnabled) private var enabled

    func makeBody(configuration: Configuration) -> some View {
        let shape = RoundedRectangle(cornerRadius: tile ? 16 : 10)
        let danger = configuration.role == .destructive
        let accent: Color = danger ? .red : .indigo
        let tinted = tile || danger
        let surface = tinted ? accent.opacity(0.09) : Color(uiColor: .secondarySystemGroupedBackground)
        let border = tinted ? accent.opacity(0.28) : Color(uiColor: .separator)
        return configuration.label
            .font(iconOnly ? .body : .subheadline.weight(.semibold))
            .foregroundStyle(prominent ? Color.white : (danger ? Color.red : Color.primary))
            .multilineTextAlignment(.center)
            .padding(iconOnly ? 0 : 10)
            .frame(minWidth: 44, maxWidth: iconOnly ? 44 : .infinity, minHeight: tile ? 100 : (iconOnly ? 44 : 48))
            .background(prominent ? accent : surface, in: shape)
            .overlay(shape.strokeBorder(prominent ? Color.clear : border, lineWidth: 1))
            .contentShape(shape)
            .opacity(enabled ? (configuration.isPressed ? 0.65 : 1) : 0.45)
    }
}

struct Workspace: View {
    @EnvironmentObject var session: Session
    @State var menu = false
    @State private var confirmSignOut = false
    @State private var signingOut = false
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
                            Link(destination: URL(string: "https://github.com/phongnguyend/Practical.CleanArchitecture")!) {
                                Label("Practical.CleanArchitecture", systemImage: "arrow.up.right.square")
                            }.buttonStyle(WorkspaceButtonStyle())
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
                    }
                    .overlay(alignment: .top) {
                        if session.section == name {
                            Capsule().fill(Color.indigo).frame(height: 3).padding(.horizontal, 6)
                        }
                    }
                    .accessibilityLabel(name == "Menu" ? "Open menu" : name)
                    .accessibilityAddTraits(session.section == name ? .isSelected : [])
                }
            }
            .opacity(session.scrolling ? 0 : 1)
            .allowsHitTesting(!session.scrolling)
        }
        .accessibilityHidden(menu)
        .overlay {
            if menu {
                WorkspaceMenu(isPresented: $menu) {
                    menu = false
                    confirmSignOut = true
                }
            }
        }
        .disabled(signingOut)
        .alert("Sign out of this device?", isPresented: $confirmSignOut) {
            Button("Cancel", role: .cancel) {}
            Button("Confirm", role: .destructive) {
                signingOut = true
                Task {
                    await session.logout()
                    signingOut = false
                }
            }
        } message: {
            Text("You will need to sign in again to access your workspace on this device.")
        }
        .overlay(alignment: .top) {
            if let toast = session.toast {
                Text(toast).padding().background(.regularMaterial, in: RoundedRectangle(cornerRadius: 14))
                    .opacity(menu ? 0 : 1).allowsHitTesting(false)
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

private struct WorkspaceMenu: View {
    @EnvironmentObject private var session: Session
    @Binding var isPresented: Bool
    let onSignOut: () -> Void

    private var destinations: [Resource] {
        Resource.allCases.filter { $0 != .entries && session.permissions.contains($0.permission) }
    }

    var body: some View {
        GeometryReader { bounds in
            ZStack(alignment: .leading) {
                Color.black.opacity(0.32)
                    .ignoresSafeArea(edges: .bottom)
                    .onTapGesture { isPresented = false }
                    .accessibilityHidden(true)

                VStack(spacing: 0) {
                    HStack {
                        Text("Menu").font(.title2.bold()).accessibilityAddTraits(.isHeader)
                        Spacer()
                        Button {
                            isPresented = false
                        } label: {
                            Image(systemName: "xmark")
                                .font(.subheadline.bold())
                                .frame(width: 32, height: 32)
                                .background(Color(uiColor: .tertiarySystemFill), in: Circle())
                                .frame(width: 44, height: 44)
                                .contentShape(Rectangle())
                        }.accessibilityLabel("Close menu")
                    }
                    .padding(.leading, 20)
                    .padding(.trailing, 10)
                    .padding(.vertical, 8)

                    Divider()
                    ScrollView {
                        VStack(spacing: 4) {
                            ForEach(destinations, id: \.self) { item in
                                destination(item)
                            }
                        }.padding(12)
                    }.scrollBounceBehavior(.basedOnSize)

                    Divider()
                    Button(role: .destructive, action: onSignOut) {
                        Label("Sign out", systemImage: "rectangle.portrait.and.arrow.right")
                            .font(.body.weight(.semibold))
                            .foregroundStyle(Color(uiColor: .systemRed))
                            .frame(maxWidth: .infinity, minHeight: 48)
                            .background(Color.red.opacity(0.09), in: RoundedRectangle(cornerRadius: 12))
                            .overlay {
                                RoundedRectangle(cornerRadius: 12).stroke(Color.red.opacity(0.3))
                            }
                            .contentShape(Rectangle())
                    }.padding(16)
                }
                .buttonStyle(.plain)
                .frame(width: min(360, bounds.size.width * 0.86), height: bounds.size.height)
                .background(Color(uiColor: .systemBackground).ignoresSafeArea(edges: .bottom))
                .shadow(color: .black.opacity(0.08), radius: 12, x: 4)
            }
            .accessibilityAction(.escape) { isPresented = false }
        }
    }

    private func destination(_ item: Resource) -> some View {
        let selected = session.section == item.rawValue
        return Button {
            session.section = item.rawValue
            isPresented = false
        } label: {
            HStack(spacing: 12) {
                Image(systemName: item.icon)
                    .frame(width: 24)
                    .foregroundStyle(selected ? Color.indigo : .secondary)
                Text(item.rawValue)
                    .font(.body.weight(selected ? .semibold : .regular))
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 0)
                if selected {
                    Image(systemName: "checkmark").font(.caption.bold())
                }
            }
            .foregroundStyle(selected ? Color.indigo : .primary)
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .frame(maxWidth: .infinity, minHeight: 50, alignment: .leading)
            .background(selected ? Color.indigo.opacity(0.12) : .clear, in: RoundedRectangle(cornerRadius: 12))
            .contentShape(Rectangle())
        }
        .accessibilityLabel(item.rawValue)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}
