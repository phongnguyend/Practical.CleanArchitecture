import SwiftUI

struct CalendarView: View {
    @State private var selected = Date()
    @State private var mode = "Compact"
    @State private var result = Row()
    @State private var editor: Document?
    @State private var issue = ""
    private let calendar = Calendar.current

    var month: DateInterval { calendar.dateInterval(of: .month, for: selected)! }
    var events: [Row] { result.rows() }

    static func date(_ item: Row, _ field: String) -> Date {
        Date(timeIntervalSince1970: (item[field] as? Double ?? 0) / 1000)
    }

    func execute(_ action: String, values: Row = [:]) {
        var args = values
        args["action"] = action
        if action == "load" {
            args["start"] = month.start.timeIntervalSince1970 * 1000
            args["end"] = month.end.timeIntervalSince1970 * 1000
        }
        guard let bytes = try? JSONSerialization.data(withJSONObject: args) else {
            return
        }
        PhoneCalendar.execute(String(decoding: bytes, as: UTF8.self)) { response in
            guard let response, let data = try? JSONSerialization.jsonObject(with: Data(response.utf8)) as? Row else {
                issue = "Calendar request failed. Refresh and try again."
                return
            }
            issue = ""
            if action == "load" {
                result = data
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
            Button("Today", systemImage: "calendar") {
                selected = Date()
            }.buttonStyle(WorkspaceButtonStyle())
            Menu(mode, systemImage: "chevron.down") {
                ForEach(["Compact", "Stacked", "Details", "List"], id: \.self) { name in
                    Button(name) { mode = name }
                }
            }.buttonStyle(WorkspaceButtonStyle())
        }.onAppear { execute("load") }
            .onChange(of: month.start) { execute("load") }
        if !issue.isEmpty {
            Text(issue).foregroundStyle(.red)
        }
        if result["allowed"] as? Bool != true {
            Button("Allow calendar access", systemImage: "calendar") {
                execute("allow")
            }.buttonStyle(WorkspaceButtonStyle(prominent: true))
            Button("Open settings", systemImage: "gearshape") {
                execute("settings")
            }.buttonStyle(WorkspaceButtonStyle())
        } else if result.rows("sources").isEmpty {
            Text("No writable calendar. Enable one on this phone.")
        } else {
            Button("Add event", systemImage: "plus") {
                editor = Document(row: [:])
            }.buttonStyle(WorkspaceButtonStyle(prominent: true))
        }
        HStack {
            Button("Previous month", systemImage: "chevron.left") { selected = calendar.date(byAdding: .month, value: -1, to: selected)! }
            Spacer()
            Text(selected.formatted(.dateTime.month(.wide).year())).font(.headline)
            Spacer()
            Button("Next month", systemImage: "chevron.right") { selected = calendar.date(byAdding: .month, value: 1, to: selected)! }
        }.labelStyle(.iconOnly).buttonStyle(WorkspaceButtonStyle(iconOnly: true))
        if mode != "List" {
            grid
        }
        let visible = events.filter { mode == "List" || occurs($0, on: selected) }
        if visible.isEmpty {
            Text("No events").foregroundStyle(.secondary)
        }
        ForEach(visible.indices, id: \.self) { index in
            let item = visible[index]
            Button {
                editor = Document(row: item)
            } label: {
                VStack(alignment: .leading) {
                    Text(item.string("title")).font(.headline)
                    Text(Self.date(item, "start").formatted())
                    Text(item.string("calendar") + " · " + item.string("location")).font(.caption)
                }.frame(maxWidth: .infinity, alignment: .leading).padding().background(.background, in: RoundedRectangle(cornerRadius: 12))
            }.buttonStyle(.plain)
        }.sheet(item: $editor) { doc in
            EventEditor(item: doc.row, sources: result.rows("sources"), day: selected, commit: execute)
        }
    }

    func occurs(_ item: Row, on day: Date) -> Bool {
        let range = calendar.dateInterval(of: .day, for: day)!
        return Self.date(item, "start") < range.end && Self.date(item, "end") > range.start
    }

    var grid: some View {
        let offset = (calendar.component(.weekday, from: month.start) + 7 - calendar.firstWeekday) % 7
        let count = calendar.range(of: .day, in: .month, for: selected)!.count
        return LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 2), count: 7)) {
            ForEach(0..<7, id: \.self) { i in
                Text(calendar.veryShortWeekdaySymbols[(i + calendar.firstWeekday - 1) % 7]).font(.caption)
            }
            ForEach(-offset..<count, id: \.self) { i in
                if i < 0 {
                    Color.clear
                } else {
                    let day = calendar.date(byAdding: .day, value: i, to: month.start)!
                    let matches = events.filter { occurs($0, on: day) }
                    let isSelected = calendar.isDate(day, inSameDayAs: selected)
                    Button {
                        selected = day
                    } label: {
                        VStack(spacing: 3) {
                            Text("\(i + 1)")
                                .font(.subheadline.weight(.semibold))
                                .frame(minWidth: 32, minHeight: 32)
                                .foregroundStyle(isSelected ? Color.white : Color.primary)
                                .background(isSelected ? Color.indigo : .clear, in: Circle())
                                .overlay {
                                    if calendar.isDateInToday(day) {
                                        Circle().strokeBorder(Color.indigo)
                                    }
                                }
                            if mode == "Details" {
                                Text(matches.first?.string("title") ?? " ").font(.caption2).lineLimit(1)
                            } else {
                                Text(String(repeating: "•", count: min(matches.count, mode == "Stacked" ? 3 : 1))).font(.caption2)
                            }
                        }
                        .frame(maxWidth: .infinity, minHeight: 48)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(day.formatted(date: .complete, time: .omitted))
                    .accessibilityAddTraits(isSelected ? .isSelected : [])
                }
            }
        }
        .padding(.vertical, 12)
        .background(Color(uiColor: .secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 14))
    }
}

struct EventEditor: View {
    @Environment(\.dismiss) var dismiss
    let item: Row
    let sources: [Row]
    let day: Date
    let commit: (String, Row) -> Void
    @State private var title = ""
    @State private var location = ""
    @State private var source = ""
    @State private var start = Date()
    @State private var end = Date()
    @State private var allDay = false
    @State private var confirm = false

    func submit(_ action: String) {
        var args = item
        args["title"] = title
        args["location"] = location
        args["source"] = source
        args["start"] = start.timeIntervalSince1970 * 1000
        args["end"] = end.timeIntervalSince1970 * 1000
        args["allDay"] = allDay
        commit(action, args)
        dismiss()
    }

    var body: some View {
        NavigationStack {
            Form {
                TextField("Title", text: $title)
                TextField("Location", text: $location)
                Picker("Calendar", selection: $source) {
                    ForEach(sources.indices, id: \.self) { i in
                        Text(sources[i].string("name")).tag(sources[i].string("id"))
                    }
                }.disabled(!item.isEmpty)
                Toggle("All day", isOn: $allDay)
                DatePicker("Start", selection: $start)
                DatePicker("End", selection: $end)
                Button("Save") { submit("save") }.disabled(title.isEmpty || end <= start || source.isEmpty)
                if !item.isEmpty {
                    Button("Delete", role: .destructive) { confirm = true }
                }
            }.disabled(item["editable"] as? Bool == false)
                .navigationTitle("Event")
                .toolbar {
                    Button("Cancel") { dismiss() }
                }
                .alert("Delete event?", isPresented: $confirm) {
                    Button("Delete", role: .destructive) { submit("delete") }
                    Button("Cancel", role: .cancel) {}
                }
                .onAppear {
                    title = item.string("title")
                    location = item.string("location")
                    source = item.isEmpty ? sources.first?.string("id") ?? "" : item.string("source")
                    start = item.isEmpty ? day : CalendarView.date(item, "start")
                    end = item.isEmpty ? day.addingTimeInterval(3600) : CalendarView.date(item, "end")
                    allDay = item["allDay"] as? Bool ?? false
                }
        }
    }
}
