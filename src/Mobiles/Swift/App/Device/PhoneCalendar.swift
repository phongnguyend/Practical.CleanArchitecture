import EventKit
import UIKit

enum PhoneCalendar {
    private static let queue = DispatchQueue(label: "classifiedads.calendar")

    private static var authorized: Bool {
        if #available(iOS 17.0, *) {
            return EKEventStore.authorizationStatus(for: .event) == .fullAccess
        }
        return EKEventStore.authorizationStatus(for: .event) == .authorized
    }

    static func execute(_ request: String, completion: @escaping (String?) -> Void) {
        guard let args = try? JSONSerialization.jsonObject(with: Data(request.utf8)) as? [String: Any],
              let action = args["action"] as? String else {
            completion(nil)
            return
        }
        DispatchQueue.main.async {
            if action == "settings" {
                UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!)
                completion("{}")
                return
            }
            if action == "allow" {
                let store = EKEventStore()
                let done: (Bool, Error?) -> Void = { [store] _, _ in
                    DispatchQueue.main.async {
                        withExtendedLifetime(store) { completion("{}") }
                    }
                }
                if #available(iOS 17.0, *) {
                    store.requestFullAccessToEvents(completion: done)
                } else {
                    store.requestAccess(to: .event, completion: done)
                }
                return
            }
            guard authorized else {
                completion(#"{"allowed":false}"#)
                return
            }
            queue.async {
                let value = try? perform(action, args)
                DispatchQueue.main.async { completion(value) }
            }
        }
    }

    private static func editable(_ event: EKEvent) -> Bool {
        event.calendar.allowsContentModifications && !event.hasRecurrenceRules && !event.isDetached
    }

    private static func milliseconds(_ date: Date) -> Int64 {
        Int64((date.timeIntervalSince1970 * 1000).rounded())
    }

    private static func color(_ calendar: EKCalendar) -> Int {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0
        guard let cg = calendar.cgColor, UIColor(cgColor: cg).getRed(&r, green: &g, blue: &b, alpha: nil) else {
            return 0x4f46e5
        }
        return (Int(r * 255) << 16) | (Int(g * 255) << 8) | Int(b * 255)
    }

    private static func perform(_ action: String, _ args: [String: Any]) throws -> String? {
        let store = EKEventStore()
        guard let from = args["start"] as? Double, let until = args["end"] as? Double, until > from else {
            return nil
        }
        let start = Date(timeIntervalSince1970: from / 1000)
        let end = Date(timeIntervalSince1970: until / 1000)
        if action == "load" {
            let sources = store.calendars(for: .event).filter { $0.allowsContentModifications }
                .map { ["id": $0.calendarIdentifier, "name": $0.title ?? "Calendar"] }
            let predicate = store.predicateForEvents(withStart: start, end: end, calendars: nil)
            let events = store.events(matching: predicate).sorted { $0.startDate < $1.startDate }
            var items = [[String: Any]]()
            for event in events {
                guard let id = event.eventIdentifier, let calendar = event.calendar else {
                    continue
                }
                let item: [String: Any] = [
                    "id": id, "source": calendar.calendarIdentifier, "calendar": calendar.title ?? "",
                    "title": event.title ?? "", "location": event.location ?? "", "color": color(calendar),
                    "start": milliseconds(event.startDate), "end": milliseconds(event.endDate),
                    "previous": milliseconds(event.startDate), "allDay": event.isAllDay, "editable": editable(event)
                ]
                items.append(item)
            }
            let result: [String: Any] = ["allowed": true, "items": items, "sources": sources]
            return String(data: try JSONSerialization.data(withJSONObject: result), encoding: .utf8)
        }
        guard let source = args["source"] as? String,
              let calendar = store.calendar(withIdentifier: source), calendar.allowsContentModifications else {
            return nil
        }
        let event: EKEvent
        if let id = args["id"] as? String {
            guard let existing = store.event(withIdentifier: id), editable(existing),
                  existing.calendar.calendarIdentifier == source,
                  let previous = args["previous"] as? NSNumber,
                  milliseconds(existing.startDate) == previous.int64Value else {
                return nil
            }
            if action == "delete" {
                try store.remove(existing, span: .thisEvent)
                return "{}"
            }
            event = existing
        } else {
            event = EKEvent(eventStore: store)
            event.calendar = calendar
        }
        guard action == "save", let title = args["title"] as? String,
              !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            return nil
        }
        event.title = title
        event.location = args["location"] as? String
        event.isAllDay = args["allDay"] as? Bool ?? false
        event.startDate = start
        event.endDate = end
        try store.save(event, span: .thisEvent)
        return "{}"
    }
}
