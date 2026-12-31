import SwiftUI

struct AuditCard: View {
    let row: Row
    @State private var expanded = false
    var body: some View {
        let action = row.string("action").replacingOccurrences(of: "_", with: " ")
        let color: Color = action.localizedCaseInsensitiveContains("delete") ? .red :
            action.localizedCaseInsensitiveContains("update") ? .orange : .green
        VStack(alignment: .leading, spacing: 8) {
            Text(action).bold().foregroundStyle(color)
            Text(row.string("createdDateTime")).font(.caption)
            Text(row.string("userName")).font(.caption)
            Button(expanded ? "Hide event details" : "View event details", systemImage: expanded ? "chevron.up" : "chevron.down") {
                expanded.toggle()
            }
            if expanded {
                Text("Full data").font(.headline)
                let raw = row["log"] ?? row
                let value = (raw as? String).flatMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) } ?? raw
                let json = try? JSONSerialization.data(withJSONObject: value, options: [.prettyPrinted, .fragmentsAllowed])
                let text = json.map { String(decoding: $0, as: UTF8.self) } ?? ""
                Text(text).font(.caption.monospaced()).textSelection(.enabled)
                Button("Copy JSON", systemImage: "doc.on.doc") { UIPasteboard.general.string = text }
            }
        }.buttonStyle(WorkspaceButtonStyle())
    }
}

struct Details: View {
    @EnvironmentObject var session: Session
    let resource: Resource
    let path: String
    let row: Row
    @State private var detail: Row = [:]
    @State private var history: [Row] = []
    @State private var download: URL?
    @State private var password = ""
    @State private var confirmation = ""
    @State private var emailAction = ""

    var body: some View {
        List {
            ForEach((resource.fields + resource.flags + ["price","starRating","fileName","size","uploadedTime","normalizedName"]).filter { detail[$0] != nil }, id: \.self) { key in
                LabeledContent(Resource.label(key), value: key == "value" && detail["isSensitive"] as? Bool == true ? "••••" : detail.string(key))
            }
            if resource == .files {
                Button("Download", systemImage: "arrow.down.doc") {
                    session.perform { download = try await session.download(path + "/download", row.string("fileName")) }
                }
                if let download {
                    ShareLink(item: download)
                }
            }
            if resource == .roles || resource == .users {
                Membership(path: path, role: resource == .roles)
            }
            if resource == .users {
                Section("Account") {
                    SecureField("New password", text: $password)
                    SecureField("Confirm password", text: $confirmation)
                    Button("Set password", systemImage: "key") {
                        session.perform {
                            try await session.request(path + "/password", "PUT", ["id": row.string("id"), "password": password])
                            password = ""
                            confirmation = ""
                            session.toast = "Password updated"
                        }
                    }.disabled(password.isEmpty || password != confirmation)
                    Button("Send reset email", systemImage: "envelope") { emailAction = "passwordresetemail" }
                    Button("Send confirmation email", systemImage: "envelope.badge") { emailAction = "emailaddressconfirmation" }
                }
            }
            if [.products, .files, .users].contains(resource) {
                Button("Audit logs", systemImage: "clock.arrow.circlepath") {
                    session.perform { history = try await session.request(path + "/auditlogs").rows() }
                }
                ForEach(history.indices, id: \.self) { index in
                    AuditCard(row: history[index])
                }
            }
        }
        .navigationTitle(row.string(resource.fields[0]))
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            detail = row
            session.perform { detail = try await session.request(path) }
        }
        .alert("Send email?", isPresented: Binding(get: { !emailAction.isEmpty }, set: { _ in emailAction = "" }), presenting: emailAction) { action in
            Button("Cancel", role: .cancel) {}
            Button("Send") {
                session.perform {
                    try await session.request(path + "/" + action, "POST", ["id": row.string("id")])
                    session.toast = "Email requested"
                }
            }
        }
    }
}

struct Membership: View {
    @EnvironmentObject var session: Session
    let path: String
    let role: Bool
    @State private var assigned: [Row] = []
    @State private var users: [Row] = []
    @State private var query = ""
    @State private var grants: Row = [:]
    @State private var selection = Set<String>()
    @State private var removing: Row?
    var endpoint: String { path + (role ? "/users" : "/roles") }
    var candidates: [Row] {
        users.filter { user in
            !assigned.contains(where: { $0.string("id") == user.string("id") }) &&
            (user.string("userName") + user.string("email")).localizedCaseInsensitiveContains(query)
        }
    }

    func refresh() {
        session.perform {
            assigned = try await session.request(endpoint).rows()
            if role {
                users = try await session.request("users").rows()
            }
        }
    }

    func change(_ user: Row, _ method: String) {
        session.perform {
            try await session.request(endpoint + "/" + user.string("id"), method)
            query = ""
            refresh()
        }
    }

    var body: some View {
        Section(role ? "Role users" : "Assigned roles") {
            Button(role ? "Refresh users" : "Refresh roles", systemImage: "arrow.clockwise") { refresh() }
            ForEach(assigned.indices, id: \.self) { i in
                let item = assigned[i]
                HStack {
                    Text(item.string("name").isEmpty ? item.string("userName") : item.string("name"))
                    Spacer()
                    if role {
                        Button("Remove", role: .destructive) { removing = item }
                    }
                }
            }
            if role {
                TextField("Username or email", text: $query)
                if !query.isEmpty {
                    ForEach(candidates.indices, id: \.self) { i in
                        Button("Assign " + candidates[i].string("userName")) { change(candidates[i], "PUT") }
                    }
                }
            }
        }.onAppear { refresh() }
        .alert("Remove assigned user?", isPresented: Binding(get: { removing != nil }, set: { _ in removing = nil }), presenting: removing) { item in
            Button("Remove", role: .destructive) { change(item, "DELETE") }
            Button("Cancel", role: .cancel) {}
        }
        if role {
            Button(grants.isEmpty ? "Manage permissions" : "Reload permissions", systemImage: "checklist") {
                session.perform {
                    grants = try await session.request(path + "/permissions")
                    selection = Set(grants["permissions"] as? [String] ?? [])
                }
            }
            let groups = grants.rows("groups")
            ForEach(groups.indices, id: \.self) { index in
                let group = groups[index]
                let permissions = group.rows("permissions")
                Section(group.string("name")) {
                    ForEach(permissions.indices, id: \.self) { i in
                        let key = permissions[i].string("key")
                        Toggle(permissions[i].string("label"), isOn: Binding(get: { selection.contains(key) }, set: { checked in
                            if checked {
                                selection.insert(key)
                            } else {
                                selection.remove(key)
                            }
                        }))
                    }
                }
            }
            if !groups.isEmpty {
                Button("Save permissions", systemImage: "checkmark") {
                    session.perform {
                        let keys = Array(selection)
                        try await session.request(path + "/permissions", "PUT", ["permissions": keys, "expectedPermissions": grants["permissions"] ?? []])
                        grants["permissions"] = keys
                        session.toast = "Permissions saved"
                    }
                }
            }
        }
    }
}
