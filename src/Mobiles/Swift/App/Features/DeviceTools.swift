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
            Button("Refresh", systemImage: "arrow.clockwise") { execute("load") }
            Spacer()
            if allowed {
                Button("Add contact", systemImage: "person.badge.plus") { execute("create") }
            }
        }.onAppear { execute("load") }
        if !allowed {
            Button("Allow contacts") { execute("allow") }
            Button("Open settings") { execute("settings") }
        }
        Text(problem).foregroundStyle(.red)
        TextField("Find contacts", text: $query).textFieldStyle(.roundedBorder)
        Picker("Filter", selection: $filter) {
            Label("All", systemImage: "person.2").tag("All")
            Label("Phone", systemImage: "phone").tag("Phone")
            Label("Email", systemImage: "envelope").tag("Email")
        }.pickerStyle(.segmented)
        let contacts = matches
        LazyVStack {
            ForEach(contacts.indices, id: \.self) { index in
                let person = contacts[index]
                VStack(alignment: .leading, spacing: 8) {
                    Button(person.string("name")) { execute("view", person) }.bold()
                    Text(person.string("company")).font(.caption)
                    ForEach(person["phones"] as? [String] ?? [], id: \.self) { phone in
                        HStack {
                            Button(phone, systemImage: "phone") { execute("call", person, value: phone) }
                            Button("Message", systemImage: "message") { execute("message", person, value: phone) }.labelStyle(.iconOnly)
                        }
                    }
                    ForEach(person["emails"] as? [String] ?? [], id: \.self) { email in
                        Button(email, systemImage: "envelope") { execute("email", person, value: email) }
                    }
                    HStack {
                        Button("Edit", systemImage: "pencil") { execute("edit", person) }
                        Spacer()
                        Button("Delete", role: .destructive) { remove = person }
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
    let actions = ["photo", "voice", "video", "screen", "qr"]
    let titles = ["Take picture", "Record voice", "Record video", "Record screen", "Scan QR"]
    let icons = ["camera", "mic", "video", "record.circle", "qrcode.viewfinder"]

    var body: some View {
        ForEach(actions.indices, id: \.self) { index in
            Button(titles[index], systemImage: icons[index]) {
                _ = PhoneMedia.execute("reset")
                status = PhoneMedia.execute(actions[index])
            }.buttonStyle(.bordered).disabled(status == "recording" || status == "waiting")
        }
        Button("Draw signature", systemImage: "signature", action: openSignature)
            .buttonStyle(.bordered).disabled(status == "recording" || status == "waiting")
        if status == "recording" {
            Button("Stop", systemImage: "stop.fill") { status = PhoneMedia.execute("stop") }
        } else if status == "ready" {
            Playback()
        } else if status != "idle" {
            Text(status).textSelection(.enabled)
        }
        Color.clear.frame(height: 1).task {
            while !Task.isCancelled {
                if status == "waiting" || status == "recording" {
                    status = PhoneMedia.execute("status")
                }
                try? await Task.sleep(for: .milliseconds(350))
            }
        }.onDisappear { _ = PhoneMedia.execute("reset") }
    }
}

struct Playback: View {
    var body: some View {
        HStack {
            Button("Preview", systemImage: "eye") { _ = PhoneMedia.execute("preview") }
            Button("Share", systemImage: "square.and.arrow.up") { _ = PhoneMedia.execute("share") }
        }.buttonStyle(.borderedProminent)
    }
}

struct Signature: View {
    @State private var strokes: [[[CGFloat]]] = []
    @State private var drawing = false
    var body: some View {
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
                if let bytes = try? JSONEncoder().encode(strokes) {
                    _ = PhoneMedia.execute("signature:" + String(decoding: bytes, as: UTF8.self))
                }
            })
        }.aspectRatio(2, contentMode: .fit)
        Button("Clear") {
            strokes = []
            _ = PhoneMedia.execute("reset")
        }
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
