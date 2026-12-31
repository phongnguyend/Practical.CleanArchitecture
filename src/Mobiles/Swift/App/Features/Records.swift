import SwiftUI
import UniformTypeIdentifiers

enum Resource: String, CaseIterable {
    case products = "Products", files = "Files", users = "Users", roles = "Roles"
    case groups = "Configuration Groups", entries = "Configuration Entries", audit = "Audit logs"

    var permission: String {
        switch self {
        case .audit:
            return "GetAuditLogs"
        case .groups, .entries:
            return "GetConfigurationEntries"
        default:
            return "Get" + rawValue
        }
    }

    var icon: String {
        switch self {
        case .products: return "shippingbox"
        case .files: return "doc"
        case .users: return "person.2"
        case .roles: return "shield"
        case .groups, .entries: return "gearshape"
        case .audit: return "clock"
        }
    }

    var fields: [String] {
        switch self {
        case .products: return ["name", "code", "description"]
        case .users: return ["userName", "email", "phoneNumber", "lockoutEnd", "accessFailedCount"]
        case .entries: return ["key", "value", "description"]
        case .files: return ["name", "description"]
        default: return ["name"]
        }
    }

    var flags: [String] {
        switch self {
        case .users: return ["emailConfirmed", "phoneNumberConfirmed", "twoFactorEnabled", "lockoutEnabled"]
        case .files: return ["encrypted"]
        case .entries: return ["isSensitive"]
        default: return []
        }
    }

    func path(group: String, page: Int) -> String {
        switch self {
        case .entries: return "configurationgroups/\(group)/entries"
        case .audit: return "auditlogentries/paged?page=\(page)&pageSize=5"
        default: return rawValue.lowercased().replacingOccurrences(of: " ", with: "")
        }
    }

    func validate(_ values: Row) throws {
        var required = [fields[0]]
        if self == .products {
            required += ["code", "description"]
        } else if self == .files {
            required.append("description")
        } else if self == .users {
            required.append("email")
        } else if self == .entries {
            required.append("value")
        }
        for field in required where values.string(field).trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            let name = self == .groups ? "Group name" : Self.label(field)
            throw Problem(name + " is required.")
        }
        if [.products, .files, .users].contains(self) && values.string(fields[0]).count < 3 {
            throw Problem(Self.label(fields[0]) + " must have at least 3 characters.")
        }
        if self == .products && values.string("code").count > 10 {
            throw Problem("Code must be at most 10 characters.")
        }
        if [.products, .files].contains(self) && values.string("description").count > 100 {
            throw Problem("Description must be at most 100 characters.")
        }
        if self == .users && !values.string("email").contains("@") {
            throw Problem("Enter a valid email.")
        }
        if self == .groups && values.string("name").count > 200 {
            throw Problem("Group name must be at most 200 characters.")
        }
    }

    static func label(_ field: String) -> String {
        if field == "userName" {
            return "Username"
        }
        let title = field.replacingOccurrences(of: "([A-Z])", with: " $1", options: .regularExpression)
        return title.prefix(1).uppercased() + title.dropFirst().lowercased()
    }
}

struct Paging: View {
    @Binding var page: Int
    let total: Int
    var size = 5

    var body: some View {
        VStack {
            Text("Page \(page) · \(total) records").font(.caption)
            HStack {
                Button("Previous", systemImage: "arrow.left") {
                    page -= 1
                }.disabled(page <= 1)
                Button("Next", systemImage: "arrow.right") {
                    page += 1
                }.disabled(page * size >= total)
            }.buttonStyle(WorkspaceButtonStyle())
        }
    }
}

struct Document: Identifiable {
    let id = UUID()
    var row: Row
}

struct Records: View {
    @EnvironmentObject var session: Session
    let resource: Resource
    var group: Row = [:]
    @State private var items: [Row] = []
    @State private var page = 1
    @State private var total = 0
    @State private var query = ""
    @State private var selected: Document?
    @State private var edit: Document?
    @State private var removing: Row?
    @State private var showImages = true
    @State private var confirmImport = false
    @State private var importing = false
    @State private var loading = false
    @State private var download: URL?
    @Environment(\.dismiss) private var dismiss
    private var path: String { resource.path(group: group.string("id"), page: page) }
    private var filtered: [Row] {
        items.filter { row in
            query.isEmpty || (resource == .audit && row.description.localizedCaseInsensitiveContains(query)) || resource.fields.contains { field in
                if field == "value" && row["isSensitive"] as? Bool == true {
                    return false
                }
                return row.string(field).localizedCaseInsensitiveContains(query)
            }
        }
    }
    private var pageItems: [Row] {
        resource == .audit ? filtered : Array(filtered.dropFirst((page - 1) * 5).prefix(5))
    }

    func load() async {
        loading = true
        defer { loading = false }
        do {
            let response = try await session.request(path)
            try Task.checkCancellation()
            items = response.rows()
            total = response["totalItems"] as? Int ?? items.count
            if resource != .audit && page > 1 && pageItems.isEmpty {
                page = 1
            }
        } catch {
            if !Task.isCancelled {
                session.error = error.localizedDescription
            }
        }
    }

    var body: some View {
        List {
            HStack {
                if resource == .entries {
                    Button("Back to groups", systemImage: "arrow.left") {
                        dismiss()
                    }.labelStyle(.iconOnly).buttonStyle(WorkspaceButtonStyle(iconOnly: true))
                }
                Text(resource == .entries ? "Configuration Entries (\(group.string("name")))" : resource.rawValue).font(.title2.bold())
                Spacer()
                Button("Refresh", systemImage: "arrow.clockwise") {
                    Task { await load() }
                }.labelStyle(.iconOnly).buttonStyle(WorkspaceButtonStyle(iconOnly: true)).disabled(loading)
            }
            if resource != .audit || !items.isEmpty {
                TextField("Search records", text: $query).textFieldStyle(.roundedBorder).onChange(of: query) { page = 1 }
            }
            if resource == .products {
                Toggle("Show images", isOn: $showImages)
            }
            if resource == .products || resource == .entries {
                HStack {
                    Button(resource == .products ? "Import CSV" : "Import Excel", systemImage: "square.and.arrow.down") {
                        confirmImport = true
                    }
                    Menu("Export", systemImage: "square.and.arrow.up") {
                        if resource == .products {
                            Button("CSV") { export("exportascsv", "Products.csv") }
                            Button("PDF") { export("exportaspdf", "Products.pdf") }
                        } else {
                            Button("Excel") { export("ExportAsExcel", "ConfigurationEntries.xlsx") }
                        }
                    }
                }.buttonStyle(WorkspaceButtonStyle())
            }
            if let download {
                ShareLink(item: download)
            }
            if loading {
                ProgressView()
            } else if pageItems.isEmpty {
                Text(resource == .audit ? "No audit logs found." : "No records found")
            }
            ForEach(pageItems.indices, id: \.self) { index in
                card(pageItems[index])
            }
            Paging(page: $page, total: resource == .audit ? total : filtered.count)
            Color.clear.frame(height: 40).listRowBackground(Color.clear)
        }
        .scrollDismissesKeyboard(.interactively)
        .navigationBarBackButtonHidden(resource == .entries)
        .task(id: path) { await load() }
        .refreshable { await load() }
        .overlay(alignment: .bottomTrailing) {
            if resource != .audit {
                Button {
                    edit = Document(row: [:])
                } label: {
                    Image(systemName: resource == .files ? "arrow.up.doc" : "plus")
                        .font(.title2.bold()).frame(width: 56, height: 56)
                        .foregroundStyle(.white).background(.indigo, in: Circle()).shadow(radius: 3)
                }.opacity(session.scrolling ? 0 : 1).allowsHitTesting(!session.scrolling)
                    .accessibilityLabel(resource == .files ? "Upload file" : resource == .groups ? "Add group" : "Add new")
                    .padding()
            }
        }
        .navigationDestination(isPresented: Binding(get: { selected != nil }, set: { shown in
            if !shown {
                selected = nil
            }
        })) {
            if let row = selected?.row {
                if resource == .groups {
                    Records(resource: .entries, group: row)
                } else {
                    Details(resource: resource, path: path + "/" + row.string("id"), row: row)
                }
            }
        }
        .sheet(item: $edit) { doc in
            Editor(resource: resource, path: path, original: doc.row, reload: load)
        }
        .alert("Delete this record?", isPresented: Binding(get: { removing != nil }, set: { _ in removing = nil }), presenting: removing) { row in
            Button("Delete", role: .destructive) {
                session.perform {
                    try await session.request(path + "/" + row.string("id"), "DELETE")
                    await load()
                }
            }
            Button("Cancel", role: .cancel) {}
        }
        .alert("Choose a file to parse? This API does not save imported rows.", isPresented: $confirmImport) {
            Button("Cancel", role: .cancel) {}
            Button("Choose file") { importing = true }
        }
        .fileImporter(isPresented: $importing, allowedContentTypes: [.data]) { result in
            session.perform {
                try await session.upload(path + (resource == .products ? "/importcsv" : "/ImportExcel"), result.get(), [:])
                await load()
                session.toast = "Import processed"
            }
        }
    }

    @ViewBuilder func card(_ row: Row) -> some View {
        if resource == .audit {
            AuditCard(row: row)
        } else {
            VStack(alignment: .leading, spacing: 10) {
                Text(row.string(resource.fields[0])).font(.headline)
                if resource == .products {
                    if showImages, let url = URL(string: row.string("imageUrl")), url.scheme == "https" {
                        AsyncImage(url: url) { image in
                            image.resizable().scaledToFit()
                        } placeholder: {
                            Image(systemName: "photo")
                        }.frame(height: 68)
                    }
                    Label(row.string("starRating") + " / 5", systemImage: "star.fill")
                }
                if resource.fields.count > 1 && row["isSensitive"] as? Bool != true {
                    Text(row.string(resource.fields[1])).foregroundStyle(.secondary)
                }
                Button(resource == .groups ? "View entries" : "Details", systemImage: "eye") {
                    selected = Document(row: row)
                }.buttonStyle(WorkspaceButtonStyle())
                HStack {
                    Button("Edit", systemImage: "pencil") {
                        edit = Document(row: row)
                    }.buttonStyle(WorkspaceButtonStyle(prominent: true))
                    Button(role: .destructive) {
                        removing = row
                    } label: {
                        Label("Delete", systemImage: "trash")
                    }.buttonStyle(WorkspaceButtonStyle())
                }
            }
        }
    }

    func export(_ endpoint: String, _ name: String) {
        session.perform {
            download = try await session.download(path + "/" + endpoint, name)
        }
    }
}

extension Session {
    func download(_ path: String, _ filename: String) async throws -> URL {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let name = (filename as NSString).lastPathComponent
        guard !["", ".", "..", "/"].contains(name) else {
            throw Problem("Invalid file name.")
        }
        let file = folder.appendingPathComponent(name)
        try await data(path).write(to: file, options: .completeFileProtection)
        return file
    }

    func upload(_ path: String, _ url: URL, _ fields: Row) async throws {
        let granted = url.startAccessingSecurityScopedResource()
        defer {
            if granted {
                url.stopAccessingSecurityScopedResource()
            }
        }
        let boundary = UUID().uuidString
        var bytes = Data()
        for (key, value) in fields {
            bytes.append(Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"\(key)\"\r\n\r\n\(value)\r\n".utf8))
        }
        let name = url.lastPathComponent.replacingOccurrences(of: "[\\r\\n\"]", with: "_", options: .regularExpression)
        bytes.append(Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"formFile\"; filename=\"\(name)\"\r\nContent-Type: application/octet-stream\r\n\r\n".utf8))
        bytes.append(try Data(contentsOf: url))
        bytes.append(Data("\r\n--\(boundary)--\r\n".utf8))
        _ = try await data(path, "POST", body: bytes, type: "multipart/form-data; boundary=\(boundary)")
    }
}
