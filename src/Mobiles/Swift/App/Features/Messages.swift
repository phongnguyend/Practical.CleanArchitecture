import SwiftUI

struct Inbox: View {
    @EnvironmentObject var session: Session
    @State private var items: [Row] = []
    @State private var total = 0
    @State private var page = 1
    @State private var test = false
    @AppStorage("push") var enabled = false

    func load() async {
        do {
            let response = try await session.request("notifications/inbox?page=\(page)")
            items = response.rows()
            total = response["total"] as? Int ?? 0
            session.refreshCount()
        } catch {
            if !Task.isCancelled {
                session.error = error.localizedDescription
            }
        }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Text("Notifications").font(.title2.bold())
                    Spacer()
                    Button("Refresh inbox", systemImage: "arrow.clockwise") {
                        Task { await load() }
                    }.labelStyle(.iconOnly).buttonStyle(WorkspaceButtonStyle(iconOnly: true))
                }
                if Services.pushAvailable {
                    Button(enabled ? "Disable notifications" : "Enable notifications", systemImage: enabled ? "bell.slash" : "bell") {
                        session.perform {
                            if enabled {
                                try await session.disablePush()
                            } else {
                                try await session.enablePush()
                            }
                        }
                    }.buttonStyle(WorkspaceButtonStyle(prominent: !enabled))
                    if test {
                        Button("Send test notification", systemImage: "paperplane") {
                            session.perform { try await session.request("notifications/test", "POST") }
                        }.buttonStyle(WorkspaceButtonStyle())
                    }
                }
                Messages(items: items, inbox: true)
                Paging(page: $page, total: total, size: 20)
            }.padding()
        }.background(Color(uiColor: .systemGroupedBackground))
        .task(id: page) { await load() }
        .task { test = (try? await session.request("notifications/status")["allowTestMessages"] as? Bool) == true }
        .refreshable { await load() }
    }
}

struct Messages: View {
    @EnvironmentObject var session: Session
    let items: [Row]
    var inbox = false
    @State private var read = Set<String>()

    func timestamp(_ row: Row) -> Date? {
        let text = row.string("createdAt")
        let date = try? Date(text, strategy: .iso8601)
        let precise = try? Date(text, strategy: .iso8601.time(includingFractionalSeconds: true))
        return date ?? precise
    }

    func day(_ row: Row) -> String {
        timestamp(row)?.formatted(.dateTime.weekday().month().day().year()) ?? String(row.string("createdAt").prefix(10))
    }

    var body: some View {
        if items.isEmpty {
            Text("No messages yet.").foregroundStyle(.secondary)
        }
        let days = items.map(day)
        let counts = Dictionary(grouping: days, by: { $0 }).mapValues { $0.count }
        ForEach(items.indices, id: \.self) { index in
            let item = items[index]
            let id = item.string("id")
            let unread = inbox && item.string("readAt").isEmpty && !read.contains(id)
            let dateLabel = days[index]
            if index == 0 || days[index - 1] != dateLabel {
                HStack {
                    Text(dateLabel).font(.subheadline.bold()).accessibilityAddTraits(.isHeader)
                    Rectangle().fill(Color(uiColor: .separator)).frame(height: 1)
                    Text(String(counts[dateLabel, default: 0]))
                        .font(.caption.bold()).padding(.horizontal, 9).padding(.vertical, 4)
                        .background(Color(uiColor: .secondarySystemGroupedBackground), in: Capsule())
                }.foregroundStyle(.secondary)
            }
            VStack(alignment: .leading, spacing: 10) {
                let title = item.string("title").isEmpty ? item.string("subject") : item.string("title")
                if !title.isEmpty {
                    Text(title).font(.headline)
                }
                Text(item.string("body"))
                HStack {
                    if let date = timestamp(item) {
                        Text(date, style: .time)
                    }
                    if inbox {
                        Text(unread ? "Unread" : "Read")
                    }
                }.font(.caption).foregroundStyle(.secondary)
                if inbox {
                    if unread {
                        Button("Mark as read", systemImage: "eye") {
                            session.perform {
                                try await session.request("notifications/inbox/\(id)/read", "PUT")
                                read.insert(id)
                                session.refreshCount()
                            }
                        }.buttonStyle(WorkspaceButtonStyle())
                    }
                } else {
                    Text(item.string("recipient") + " " + item.string("status")).font(.caption)
                    if item["pending"] != nil {
                        Text("Pending \(item.string("pending")) · Completed \(item.string("completed")) · Failed \(item.string("failed"))").font(.caption)
                    }
                }
            }.frame(maxWidth: .infinity, alignment: .leading).padding()
                .background(unread ? Color.indigo.opacity(0.15) : Color(uiColor: .secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16))
        }
    }
}

struct Composer: View {
    @EnvironmentObject var session: Session
    let channel: Channel
    @State private var from = ""
    @State private var recipient = ""
    @State private var title = ""
    @State private var message = ""
    @State private var status = ""
    @State private var queue = Row()
    @State private var busy = false

    func refresh() async throws {
        queue = try await session.request(channel.path)
    }

    func submit() async throws {
        if message.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ||
            (channel != .sms && title.isEmpty) || (!channel.personal && recipient.isEmpty) ||
            (channel == .email && from.isEmpty) {
            status = channel.personal ? "Title and message are required." : "Complete all required fields."
            return
        }
        busy = true
        defer { busy = false }
        let payload = channel.personal ? ["title": title, "body": message] :
            ["from": from, "recipient": recipient, "subject": title, "body": message]
        try await session.request(channel.path, "POST", payload)
        title = ""
        message = ""
        status = channel == .inbox ? "Notification created" : "Message queued successfully"
        session.refreshCount()
        try await refresh()
    }

    var body: some View {
        Group {
            Button(channel == .inbox ? "Refresh messages" : "Refresh queue", systemImage: "arrow.clockwise") {
                session.perform { try await refresh() }
            }.buttonStyle(WorkspaceButtonStyle())
            if channel != .inbox {
                Text("Provider: " + queue.string("provider") + " · Queued messages may be delivered.").font(.caption)
            }
            if channel == .email {
                TextField("From", text: $from)
            }
            if !channel.personal {
                TextField(channel == .sms ? "Phone number" : "Recipient", text: $recipient)
            }
            if channel != .sms {
                TextField(channel.personal ? "Title" : "Subject", text: $title)
            }
            TextField("Message", text: $message, axis: .vertical).lineLimit(3...6)
            Button(channel == .inbox ? "Create notification" : "Queue message", systemImage: "paperplane") {
                session.perform { try await submit() }
            }.buttonStyle(WorkspaceButtonStyle(prominent: true)).disabled(busy)
            if !status.isEmpty {
                Text(status)
            }
            Divider()
            Text("Recent messages").font(.headline)
            Messages(items: queue.rows())
        }.textFieldStyle(.roundedBorder)
        .task {
            do {
                try await refresh()
            } catch {
                status = error.localizedDescription
            }
        }
    }
}
