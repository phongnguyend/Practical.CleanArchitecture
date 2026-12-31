import SwiftUI

struct Editor: View {
    @EnvironmentObject var session: Session
    @Environment(\.dismiss) var dismiss
    let resource: Resource
    let path: String
    let original: Row
    let reload: () async -> Void
    @State private var values: Row = [:]
    @State private var file: URL?
    @State private var picking = false
    @State private var dirty = false
    @State private var discard = false
    @State private var saving = false
    @State private var problem = ""
    var id: String { original.string("id") }

    var body: some View {
        NavigationStack {
            Form {
                if resource == .files && id.isEmpty {
                    Button(file?.lastPathComponent ?? "Choose file", systemImage: "paperclip") {
                        picking = true
                    }.buttonStyle(WorkspaceButtonStyle())
                }
                ForEach(resource.fields, id: \.self) { field in
                    let input = Binding<String>(get: { values.string(field) }, set: { text in
                        dirty = true
                        problem = ""
                        values[field] = text
                    })
                    if field == "value" && values["isSensitive"] as? Bool == true {
                        SecureField("Value", text: input)
                    } else {
                        TextField(Resource.label(field), text: input)
                            .autocorrectionDisabled().textInputAutocapitalization(.never)
                    }
                }
                ForEach(resource.flags, id: \.self) { flag in
                    Toggle(Resource.label(flag), isOn: Binding(get: { values[flag] as? Bool ?? false }, set: { value in
                        dirty = true
                        values[flag] = value
                    })).disabled(resource == .files && !id.isEmpty)
                }
            }
            .safeAreaInset(edge: .top, spacing: 0) {
                if !problem.isEmpty {
                    Label(problem, systemImage: "exclamationmark.circle")
                        .foregroundStyle(.red)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding()
                        .background(.bar)
                }
            }
            .navigationTitle((id.isEmpty ? "Add " : "Edit ") + resource.rawValue)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        if dirty {
                            discard = true
                        } else {
                            dismiss()
                        }
                    }.disabled(saving)
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") { Task { await save() } }.disabled(saving)
                }
            }
            .alert("Discard unsaved changes?", isPresented: $discard) {
                Button("Cancel", role: .cancel) {}
                Button("Confirm", role: .destructive) { dismiss() }
            }
            .interactiveDismissDisabled(dirty || saving)
            .onAppear {
                if !dirty {
                    values = original
                }
            }
            .fileImporter(isPresented: $picking, allowedContentTypes: [.data]) { result in
                if case .success(let selected) = result {
                    file = selected
                    problem = ""
                    dirty = true
                }
            }
        }
    }

    func save() async {
        guard !saving else {
            return
        }
        saving = true
        defer { saving = false }
        do {
            var payload = Row()
            for key in resource.fields {
                let text = values.string(key).trimmingCharacters(in: .whitespacesAndNewlines)
                payload[key] = text
            }
            try resource.validate(payload)
            for flag in resource.flags {
                payload[flag] = values[flag] as? Bool ?? false
            }
            if resource == .users {
                payload["accessFailedCount"] = Int(values.string("accessFailedCount")) ?? 0
                if values.string("lockoutEnd").isEmpty {
                    payload["lockoutEnd"] = NSNull()
                }
            }
            if resource == .entries {
                payload["groupId"] = String(path.split(separator: "/")[1])
            }
            if resource == .files && id.isEmpty {
                guard let file else {
                    throw Problem("Choose a file.")
                }
                try await session.upload(path, file, payload)
            } else {
                if !id.isEmpty && resource != .groups {
                    payload["id"] = id
                }
                if resource == .files {
                    payload["fileName"] = original["fileName"]
                }
                try await session.request(id.isEmpty ? path : path + "/" + id, id.isEmpty ? "POST" : "PUT", payload)
            }
            dismiss()
            await reload()
        } catch {
            problem = error.localizedDescription
        }
    }
}
