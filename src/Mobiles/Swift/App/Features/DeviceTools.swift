import SwiftUI
import MapKit

struct ContactsView: View {
    @State private var allowed = false
    @State private var query = ""
    @State private var filter = "All"
    @State private var people: [Row] = []
    @State private var remove: Row?
    @State private var problem = ""
    private var matches: [Row] {
        people.filter { person in
            let key = filter == "Phone" ? "phones" : "emails"
            let values = (person[key] as? [String]) ?? []
            return (filter == "All" || !values.isEmpty) && (query.isEmpty || person.description.localizedCaseInsensitiveContains(query))
        }
    }

    func execute(_ action: String, _ person: Row = [:], value: String = "") {
        let args = ["action": action, "id": person.string("id"), "value": value]
        guard let data = try? JSONEncoder().encode(args) else {
            return
        }
        PhoneContacts.execute(String(decoding: data, as: UTF8.self)) { response in
            guard let response else {
                problem = "Could not complete contact action."
                return
            }
            problem = ""
            if action == "load" {
                let result = try? JSONSerialization.jsonObject(with: Data(response.utf8)) as? Row
                allowed = result?["allowed"] as? Bool ?? false
                people = result?.rows() ?? []
            } else {
                execute("load")
            }
        }
    }

    var body: some View {
        HStack {
            Button("Refresh", systemImage: "arrow.clockwise") {
                execute("load")
            }.labelStyle(.iconOnly).buttonStyle(WorkspaceButtonStyle(iconOnly: true))
            if allowed {
                Button("Add contact", systemImage: "person.badge.plus") {
                    execute("create")
                }.buttonStyle(WorkspaceButtonStyle(prominent: true))
            }
        }.onAppear { execute("load") }
        if !allowed {
            Button("Allow contacts", systemImage: "person.2") {
                execute("allow")
            }.buttonStyle(WorkspaceButtonStyle(prominent: true))
            Button("Open settings", systemImage: "gearshape") {
                execute("settings")
            }.buttonStyle(WorkspaceButtonStyle())
        }
        if !problem.isEmpty {
            Text(problem).foregroundStyle(.red)
        }
        TextField("Find contacts", text: $query).textFieldStyle(.roundedBorder)
        HStack {
            ForEach(["All", "Phone", "Email"], id: \.self) { name in
                Button(name, systemImage: name == "All" ? "person.2" : (name == "Phone" ? "phone" : "envelope")) {
                    filter = name
                }
                .buttonStyle(WorkspaceButtonStyle(prominent: filter == name))
                .accessibilityAddTraits(filter == name ? .isSelected : [])
            }
        }
        let contacts = matches
        if allowed && contacts.isEmpty {
            Text("No contacts found").foregroundStyle(.secondary)
        }
        LazyVStack(spacing: 12) {
            ForEach(contacts.indices, id: \.self) { index in
                let person = contacts[index]
                VStack(alignment: .leading, spacing: 8) {
                    Button(person.string("name")) { execute("view", person) }.bold()
                    if !person.string("company").isEmpty {
                        Text(person.string("company")).font(.caption)
                    }
                    ForEach(person["phones"] as? [String] ?? [], id: \.self) { phone in
                        HStack {
                            Button(phone, systemImage: "phone") { execute("call", person, value: phone) }
                            Button("Message", systemImage: "message") { execute("message", person, value: phone) }.labelStyle(.iconOnly).buttonStyle(WorkspaceButtonStyle(iconOnly: true))
                        }
                    }
                    ForEach(person["emails"] as? [String] ?? [], id: \.self) { email in
                        Button(email, systemImage: "envelope") { execute("email", person, value: email) }
                    }
                    HStack {
                        Button("Edit", systemImage: "pencil") {
                            execute("edit", person)
                        }.buttonStyle(WorkspaceButtonStyle(prominent: true))
                        Button(role: .destructive) {
                            remove = person
                        } label: {
                            Label("Delete", systemImage: "trash")
                        }.buttonStyle(WorkspaceButtonStyle())
                    }
                }.padding().background(.background, in: RoundedRectangle(cornerRadius: 16))
            }
        }.alert("Delete this contact from your phone?", isPresented: Binding(get: { remove != nil }, set: { _ in remove = nil }), presenting: remove) { person in
            Button("Delete", role: .destructive) { execute("delete", person) }
            Button("Cancel", role: .cancel) {}
        }
    }
}

struct Media: View {
    let openSignature: () -> Void
    @State private var status = "idle"
    @Environment(\.dynamicTypeSize) private var typeSize
    private let tools = [
        (title: "Take picture", icon: "camera", command: "photo"),
        (title: "Record voice", icon: "mic", command: "voice"),
        (title: "Record video", icon: "video", command: "video"),
        (title: "Record screen", icon: "record.circle", command: "screen"),
        (title: "Scan QR", icon: "qrcode.viewfinder", command: "qr"),
        (title: "Draw signature", icon: "signature", command: "signature")
    ]

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if status == "idle" {
                Text("Capture and preview on this device. Choose what to share.")
                    .foregroundStyle(.secondary)
                let columns = Array(repeating: GridItem(.flexible(), spacing: 12), count: typeSize.isAccessibilitySize ? 1 : 2)
                LazyVGrid(columns: columns, spacing: 12) {
                    ForEach(tools, id: \.command) { tool in
                        Button {
                            if tool.command == "signature" {
                                openSignature()
                            } else {
                                _ = PhoneMedia.execute("reset")
                                status = PhoneMedia.execute(tool.command)
                            }
                        } label: {
                            VStack(spacing: 10) {
                                Image(systemName: tool.icon).font(.system(size: 25))
                                    .frame(height: 30)
                                Text(tool.title).fixedSize(horizontal: false, vertical: true)
                            }
                        }
                        .buttonStyle(WorkspaceButtonStyle(tile: true))
                        .accessibilityLabel(tool.title)
                    }
                }
            } else if status == "recording" {
                Label("Recording locally", systemImage: "record.circle").foregroundStyle(.red)
                Button(role: .destructive) {
                    status = PhoneMedia.execute("stop")
                } label: {
                    Label("Stop recording", systemImage: "stop.fill")
                }.buttonStyle(WorkspaceButtonStyle())
            } else {
                if status == "ready" {
                    Label("Capture ready", systemImage: "checkmark.circle")
                    Playback()
                } else if status == "waiting" {
                    ProgressView("Waiting for capture...")
                } else if status.hasPrefix("qr:") {
                    Label("QR code", systemImage: "qrcode")
                    Text(String(status.dropFirst(3))).textSelection(.enabled)
                } else {
                    Text(String(status.dropFirst("error:".count))).foregroundStyle(.red)
                }
                Button("Back to Media", systemImage: "arrow.left") {
                    status = PhoneMedia.execute("reset")
                }.buttonStyle(WorkspaceButtonStyle())
            }
        }
        .task(id: status) {
            while !Task.isCancelled && (status == "waiting" || status == "recording") {
                do {
                    try await Task.sleep(for: .milliseconds(350))
                } catch {
                    return
                }
                status = PhoneMedia.execute("status")
            }
        }
        .onDisappear {
            _ = PhoneMedia.execute("reset")
        }
    }
}

struct Playback: View {
    var body: some View {
        HStack {
            Button("Preview", systemImage: "eye") { _ = PhoneMedia.execute("preview") }
            Button("Share", systemImage: "square.and.arrow.up") { _ = PhoneMedia.execute("share") }
        }.buttonStyle(WorkspaceButtonStyle())
    }
}

struct Signature: View {
    @State private var strokes: [[[CGFloat]]] = []
    @State private var drawing = false
    private func updatePreview() {
        if strokes.isEmpty {
            _ = PhoneMedia.execute("reset")
        } else if let bytes = try? JSONEncoder().encode(strokes) {
            _ = PhoneMedia.execute("signature:" + String(decoding: bytes, as: UTF8.self))
        }
    }

    var body: some View {
        Text("Sign inside the box with your finger.").foregroundStyle(.secondary)
        GeometryReader { proxy in
            Canvas { context, size in
                for stroke in strokes {
                    var path = Path()
                    for (index, point) in stroke.enumerated() {
                        let position = CGPoint(x: point[0] * size.width, y: point[1] * size.height)
                        if index == 0 {
                            path.move(to: position)
                        } else {
                            path.addLine(to: position)
                        }
                    }
                    context.stroke(path, with: .color(.indigo), lineWidth: 2)
                }
            }.background(.white).contentShape(Rectangle())
            .highPriorityGesture(DragGesture(minimumDistance: 0).onChanged { drag in
                if !drawing {
                    strokes.append([])
                    drawing = true
                }
                strokes[strokes.count - 1].append([drag.location.x / proxy.size.width, drag.location.y / proxy.size.height])
            }.onEnded { _ in
                drawing = false
                updatePreview()
            })
        }
        .aspectRatio(2, contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(Color(uiColor: .separator)))
        HStack(spacing: 12) {
            Button("Undo", systemImage: "arrow.uturn.backward") {
                if !strokes.isEmpty {
                    strokes.removeLast()
                    updatePreview()
                }
            }
            Button("Clear", systemImage: "eraser") {
                strokes = []
                updatePreview()
            }
        }.buttonStyle(WorkspaceButtonStyle()).disabled(strokes.isEmpty)
        Playback().disabled(strokes.isEmpty).onDisappear { _ = PhoneMedia.execute("reset") }
    }
}

final class Position: NSObject, ObservableObject, CLLocationManagerDelegate {
    let manager = CLLocationManager()
    @Published var point: CLLocationCoordinate2D?
    @Published var issue = ""
    @Published var accuracy = 0.0

    func find() {
        manager.delegate = self
        if manager.authorizationStatus == .notDetermined {
            manager.requestWhenInUseAuthorization()
        } else {
            manager.requestLocation()
        }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus == .authorizedWhenInUse || manager.authorizationStatus == .authorizedAlways {
            manager.requestLocation()
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        issue = ""
        accuracy = locations.last?.horizontalAccuracy ?? 0
        point = locations.last?.coordinate
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        issue = "Check location permissions and try again."
    }
}
