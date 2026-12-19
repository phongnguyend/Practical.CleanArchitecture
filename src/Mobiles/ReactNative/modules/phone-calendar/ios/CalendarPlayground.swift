import EventKit
import EventKitUI
import UIKit

final class CalendarPlayground: UITableViewController, EKEventEditViewDelegate {
    private let store = EKEventStore()
    private var selected = Date()
    private enum Mode: String, CaseIterable {
        case compact = "Compact"
        case stacked = "Stacked"
        case details = "Details"
        case list = "List"

        var symbol: String {
            switch self {
            case .compact: return "rectangle.split.3x1"
            case .stacked: return "rectangle.grid.1x2"
            case .details: return "list.bullet.rectangle"
            case .list: return "list.bullet"
            }
        }
    }

    private var mode = Mode.details
    private let viewButton = UIButton(type: .system)
    private var sections: [(date: Date, items: [EKEvent])] = []
    private let heading = UILabel()
    private let status = UILabel()
    private let allow = UIButton(type: .system)
    private let controls = UIStackView()
    private var requesting = false

    var availabilityChanged: (() -> Void)?
    private(set) var canAdd = false

    private let grid = UIStackView()
    private let dayHeading = UILabel()
    private let count = UILabel()
    private var monthEvents: [EKEvent] = []
    private let brand = UIColor(red: 0.31, green: 0.27, blue: 0.90, alpha: 1)

    override func viewDidLoad() {
        super.viewDidLoad()
        tableView.backgroundColor = .clear
        tableView.contentInset.bottom = 80
        heading.font = .preferredFont(forTextStyle: .headline)
        heading.adjustsFontSizeToFitWidth = true
        heading.minimumScaleFactor = 0.75
        status.numberOfLines = 0
        status.textAlignment = .center
        status.textColor = .secondaryLabel
        allow.addTarget(self, action: #selector(authorize), for: .touchUpInside)
        tableView.rowHeight = UITableView.automaticDimension
        tableView.estimatedRowHeight = 98
        controls.alignment = .center
        controls.addArrangedSubview(heading)
        for offset in [0, -1, 1] {
            let button = UIButton(type: .system)
            button.tintColor = .systemIndigo
            if offset == 0 {
                button.setTitle("Today", for: .normal)
                button.setContentHuggingPriority(.required, for: .horizontal)
                button.setContentCompressionResistancePriority(.required, for: .horizontal)
            } else {
                button.setImage(UIImage(systemName: offset < 0 ? "chevron.left" : "chevron.right"), for: .normal)
                button.accessibilityLabel = offset < 0 ? "Previous month" : "Next month"
            }
            button.tag = offset
            button.addTarget(self, action: #selector(changeMonth(_:)), for: .touchUpInside)
            button.widthAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
            button.heightAnchor.constraint(equalToConstant: 44).isActive = true
            controls.addArrangedSubview(button)
        }
        viewButton.accessibilityLabel = "Calendar view"
        viewButton.showsMenuAsPrimaryAction = true
        viewButton.widthAnchor.constraint(equalToConstant: 44).isActive = true
        viewButton.heightAnchor.constraint(equalToConstant: 44).isActive = true
        controls.addArrangedSubview(viewButton)
        updateViewMenu()
        grid.axis = .vertical
        grid.backgroundColor = .secondarySystemGroupedBackground
        grid.layer.cornerRadius = 18
        grid.isLayoutMarginsRelativeArrangement = true
        grid.layoutMargins = UIEdgeInsets(top: 8, left: 8, bottom: 10, right: 8)
        grid.addArrangedSubview(controls)
        dayHeading.font = .preferredFont(forTextStyle: .headline)
        dayHeading.numberOfLines = 0
        count.font = .preferredFont(forTextStyle: .subheadline)
        count.textColor = .secondaryLabel
        count.setContentCompressionResistancePriority(.required, for: .horizontal)
        let agenda = UIStackView(arrangedSubviews: [dayHeading, count])
        agenda.spacing = 8
        let header = UIStackView(arrangedSubviews: [grid, agenda, status, allow])
        header.axis = .vertical
        header.spacing = 16
        header.isLayoutMarginsRelativeArrangement = true
        header.layoutMargins = .zero
        tableView.tableHeaderView = header
        NotificationCenter.default.addObserver(self, selector: #selector(refresh),
            name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    private func updateViewMenu() {
        viewButton.accessibilityValue = mode.rawValue
        viewButton.setImage(UIImage(systemName: mode.symbol), for: .normal)
        viewButton.menu = UIMenu(children: Mode.allCases.map { option in
            UIAction(title: option.rawValue, image: UIImage(systemName: option.symbol),
                     state: option == mode ? .on : .off) { [weak self] _ in
                guard let self = self else {
                    return
                }
                self.mode = option
                self.updateViewMenu()
                self.showSelection()
                self.tableView.setContentOffset(CGPoint(x: 0, y: -self.tableView.adjustedContentInset.top), animated: false)
            }
        })
    }

    private func week(height: CGFloat) -> UIStackView {
        let row = UIStackView()
        row.distribution = .fillEqually
        row.heightAnchor.constraint(equalToConstant: height).isActive = true
        grid.addArrangedSubview(row)
        return row
    }

    private func events(on date: Date) -> [EKEvent] {
        guard let interval = Calendar.current.dateInterval(of: .day, for: date) else {
            return []
        }
        return monthEvents.filter {
            $0.startDate < interval.end && ($0.endDate > interval.start || $0.startDate == interval.start)
        }
    }

    private func showSelection() {
        let calendar = Calendar.current
        guard let first = calendar.dateInterval(of: .month, for: selected)?.start,
              let days = calendar.range(of: .day, in: .month, for: selected) else {
            return
        }
        for row in grid.arrangedSubviews.dropFirst() {
            row.removeFromSuperview()
        }
        sections.removeAll()
        dayHeading.superview?.isHidden = mode == .list
        if mode == .list {
            for day in days {
                guard let date = calendar.date(byAdding: .day, value: day - 1, to: first) else {
                    continue
                }
                let items = events(on: date)
                if !items.isEmpty {
                    sections.append((date, items))
                }
            }
        } else {
            renderGrid(first: first, days: days)
            let items = events(on: selected)
            sections.append((selected, items))
            dayHeading.text = dayTitle(selected)
            count.text = items.count == 1 ? "1 event" : "\(items.count) events"
        }
        let empty = mode == .list ? "No events this month" : "No events scheduled"
        status.text = !canAdd ? "No writable calendar. Add a calendar account in Settings."
            : sections.first?.items.isEmpty != false ? empty : nil
        status.isHidden = status.text == nil
        tableView.reloadData()
        tableView.setNeedsLayout()
    }

    private func dayTitle(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.setLocalizedDateFormatFromTemplate("EEEE MMM d")
        return formatter.string(from: date)
    }

    private func renderGrid(first: Date, days: Range<Int>) {
        let calendar = Calendar.current
        let weekday = week(height: 32)
        for index in 0..<7 {
            let label = UILabel()
            label.text = calendar.shortWeekdaySymbols[(calendar.firstWeekday - 1 + index) % 7]
            label.textAlignment = .center
            label.textColor = .secondaryLabel
            label.font = .preferredFont(forTextStyle: .caption1)
            label.adjustsFontSizeToFitWidth = true
            weekday.addArrangedSubview(label)
        }
        let offset = (calendar.component(.weekday, from: first) - calendar.firstWeekday + 7) % 7
        let cells = ((offset + days.count + 6) / 7) * 7
        var row = weekday
        for index in 0..<cells {
            if index % 7 == 0 {
                row = week(height: mode == .details ? 80 : mode == .stacked ? 58 : 46)
            }
            let day = index - offset + 1
            guard days.contains(day), let date = calendar.date(byAdding: .day, value: day - 1, to: first) else {
                row.addArrangedSubview(UIView())
                continue
            }
            let items = events(on: date)
            let active = calendar.isDate(date, inSameDayAs: selected)
            let button = UIButton(type: .custom)
            button.accessibilityLabel = DateFormatter.localizedString(from: date, dateStyle: .full, timeStyle: .none)
            button.accessibilityValue = items.count == 1 ? "1 event" : "\(items.count) events"
            if active {
                button.accessibilityTraits.insert(.selected)
            }
            button.addAction(UIAction { [weak self] _ in
                self?.selected = date
                self?.showSelection()
            }, for: .touchUpInside)
            let number = UILabel()
            number.text = String(day)
            number.font = .systemFont(ofSize: 16, weight: active ? .semibold : .regular)
            number.textColor = active ? .white : .label
            number.textAlignment = .center
            number.backgroundColor = active ? brand : .clear
            number.layer.cornerRadius = 17
            number.clipsToBounds = true
            if calendar.isDateInToday(date) && !active {
                number.layer.borderColor = UIColor.systemIndigo.cgColor
                number.layer.borderWidth = 1.5
            }
            button.addSubview(number)
            number.translatesAutoresizingMaskIntoConstraints = false
            NSLayoutConstraint.activate([
                number.centerXAnchor.constraint(equalTo: button.centerXAnchor),
                number.topAnchor.constraint(equalTo: button.topAnchor, constant: 2),
                number.widthAnchor.constraint(equalToConstant: 34),
                number.heightAnchor.constraint(equalToConstant: 34)
            ])
            addIndicators(items, to: button, below: number)
            row.addArrangedSubview(button)
        }
    }

    private func addIndicators(_ items: [EKEvent], to button: UIButton, below number: UILabel) {
        if mode == .compact {
            var colors = [UIColor]()
            for item in items {
                let color = UIColor(cgColor: item.calendar.cgColor)
                if !colors.contains(color) {
                    colors.append(color)
                }
                if colors.count == 3 {
                    break
                }
            }
            for (position, color) in colors.enumerated() {
                let dot = UIView()
                dot.isUserInteractionEnabled = false
                dot.backgroundColor = color
                dot.layer.cornerRadius = 2
                button.addSubview(dot)
                dot.translatesAutoresizingMaskIntoConstraints = false
                NSLayoutConstraint.activate([
                    dot.widthAnchor.constraint(equalToConstant: 4),
                    dot.heightAnchor.constraint(equalToConstant: 4),
                    dot.topAnchor.constraint(equalTo: number.bottomAnchor, constant: 3),
                    dot.centerXAnchor.constraint(equalTo: button.centerXAnchor,
                        constant: CGFloat(2 * position - colors.count + 1) * 3)
                ])
            }
            return
        }
        let details = mode == .details
        for (position, item) in items.prefix(details ? 2 : 3).enumerated() {
            let color = UIColor(cgColor: item.calendar.cgColor)
            let marker = UILabel()
            marker.backgroundColor = details ? color.withAlphaComponent(0.22) : color
            marker.layer.cornerRadius = details ? 5 : 2
            marker.clipsToBounds = true
            if details {
                marker.font = .systemFont(ofSize: 11, weight: .medium)
                marker.textAlignment = .center
                marker.text = position == 1 && items.count > 2 ? "+\(items.count - 1)" : (item.title ?? "Untitled")
            }
            button.addSubview(marker)
            marker.translatesAutoresizingMaskIntoConstraints = false
            NSLayoutConstraint.activate([
                marker.leadingAnchor.constraint(equalTo: button.leadingAnchor, constant: details ? 1 : 5),
                marker.trailingAnchor.constraint(equalTo: button.trailingAnchor, constant: details ? -1 : -5),
                marker.heightAnchor.constraint(equalToConstant: details ? 18 : 4),
                marker.topAnchor.constraint(equalTo: number.bottomAnchor,
                    constant: 2 + CGFloat(position) * (details ? 20 : 6))
            ])
        }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        guard let header = tableView.tableHeaderView else {
            return
        }
        let size = header.systemLayoutSizeFitting(CGSize(width: tableView.bounds.width, height: 0),
            withHorizontalFittingPriority: .required, verticalFittingPriority: .fittingSizeLevel)
        if header.frame.size != size {
            header.frame.size = size
            tableView.tableHeaderView = header
        }
    }

    @objc private func changeMonth(_ sender: UIButton) {
        selected = sender.tag == 0 ? Date() : Calendar.current.date(byAdding: .month, value: sender.tag, to: selected) ?? selected
        refresh()
    }

    private var authorized: Bool {
        if #available(iOS 17, *) {
            return EKEventStore.authorizationStatus(for: .event) == .fullAccess
        }
        return EKEventStore.authorizationStatus(for: .event) == .authorized
    }

    @objc private func authorize() {
        let state = EKEventStore.authorizationStatus(for: .event)
        if state == .denied || state == .restricted {
            if let url = URL(string: UIApplication.openSettingsURLString) {
                UIApplication.shared.open(url)
            }
            return
        }
        guard !requesting else {
            return
        }
        requesting = true
        let completed: (Bool, Error?) -> Void = { [weak self] _, _ in
            DispatchQueue.main.async {
                self?.requesting = false
                self?.refresh()
            }
        }
        if #available(iOS 17, *) {
            store.requestFullAccessToEvents(completion: completed)
        } else {
            store.requestAccess(to: .event, completion: completed)
        }
    }

    @objc func refresh() {
        let previous = canAdd
        defer {
            if previous != canAdd {
                availabilityChanged?()
            }
        }
        let granted = authorized
        sections.removeAll()
        monthEvents.removeAll()
        grid.isHidden = !granted
        dayHeading.superview?.isHidden = !granted
        allow.isHidden = granted
        canAdd = false
        if granted, let range = Calendar.current.dateInterval(of: .month, for: selected) {
            let formatter = DateFormatter()
            formatter.setLocalizedDateFormatFromTemplate("MMMM yyyy")
            heading.text = formatter.string(from: selected)
            let predicate = store.predicateForEvents(withStart: range.start, end: range.end, calendars: nil)
            monthEvents = store.events(matching: predicate).sorted { $0.startDate < $1.startDate }
            canAdd = store.calendars(for: .event).contains { $0.allowsContentModifications }
            showSelection()
        } else {
            status.isHidden = false
            status.text = "Allow access to view and manage events on this phone. Changes may sync to your calendar account."
            let state = EKEventStore.authorizationStatus(for: .event)
            allow.setTitle(state == .denied || state == .restricted ? "Open app settings" : "Allow calendar access", for: .normal)
            tableView.reloadData()
            tableView.setNeedsLayout()
        }
    }

    override func numberOfSections(in tableView: UITableView) -> Int {
        sections.count
    }

    override func tableView(_ tableView: UITableView, titleForHeaderInSection section: Int) -> String? {
        mode == .list ? dayTitle(sections[section].date) : nil
    }

    override func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int {
        sections[section].items.count
    }

    private func editable(_ event: EKEvent) -> Bool {
        event.calendar.allowsContentModifications && !event.hasRecurrenceRules && !event.isDetached
    }

    private func eventTime(_ event: EKEvent) -> String {
        let formatter = DateIntervalFormatter()
        let end = event.isAllDay ? event.endDate.addingTimeInterval(-1) : event.endDate!
        let sameDay = Calendar.current.isDate(event.startDate, inSameDayAs: end)
        if sameDay && event.isAllDay {
            return "All day"
        }
        formatter.dateStyle = sameDay ? .none : .medium
        formatter.timeStyle = event.isAllDay ? .none : .short
        return formatter.string(from: event.startDate, to: end)
    }

    override func tableView(_ tableView: UITableView, cellForRowAt indexPath: IndexPath) -> UITableViewCell {
        let event = sections[indexPath.section].items[indexPath.row]
        let cell = UITableViewCell(style: .subtitle, reuseIdentifier: nil)
        var content = cell.defaultContentConfiguration()
        content.text = event.title
        content.textProperties.font = .preferredFont(forTextStyle: .headline)
        content.textProperties.numberOfLines = 0
        content.secondaryText = [eventTime(event), event.calendar.title, event.location]
            .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: "  \u{00b7}  ")
        content.secondaryTextProperties.color = .secondaryLabel
        content.secondaryTextProperties.numberOfLines = 0
        content.image = UIImage(systemName: "circle.fill")
        content.imageProperties.tintColor = UIColor(cgColor: event.calendar.cgColor)
        content.directionalLayoutMargins = NSDirectionalEdgeInsets(top: 16, leading: 14, bottom: 16, trailing: 14)
        cell.contentConfiguration = content
        cell.accessoryType = .disclosureIndicator
        return cell
    }

    override func tableView(_ tableView: UITableView, didSelectRowAt indexPath: IndexPath) {
        tableView.deselectRow(at: indexPath, animated: true)
        let event = sections[indexPath.section].items[indexPath.row]
        let details = EKEventViewController()
        details.event = event
        details.allowsEditing = false
        details.allowsCalendarPreview = false
        details.navigationItem.leftBarButtonItem = UIBarButtonItem(systemItem: .close, primaryAction: UIAction { [weak self] _ in
            self?.dismiss(animated: true)
        })
        if editable(event) {
            details.navigationItem.rightBarButtonItem = UIBarButtonItem(systemItem: .edit, primaryAction: UIAction { [weak self] _ in
                self?.dismiss(animated: true) { self?.edit(event) }
            })
        } else {
            details.title = "Read only"
        }
        present(UINavigationController(rootViewController: details), animated: true)
    }

    func create() {
        guard canAdd else {
            return
        }
        let event = EKEvent(eventStore: store)
        event.calendar = store.defaultCalendarForNewEvents ?? store.calendars(for: .event).first { $0.allowsContentModifications }
        let calendar = Calendar.current
        let hour = calendar.isDateInToday(selected) ? min(23, calendar.component(.hour, from: Date()) + 1) : 9
        event.startDate = calendar.date(bySettingHour: hour, minute: 0, second: 0, of: selected)
        event.endDate = event.startDate.addingTimeInterval(3600)
        edit(event)
    }

    private func edit(_ event: EKEvent) {
        let editor = EKEventEditViewController()
        editor.eventStore = store
        editor.event = event
        editor.editViewDelegate = self
        present(editor, animated: true)
    }

    func eventEditViewController(_ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction) {
        if action == .saved, let start = controller.event?.startDate {
            selected = start
        }
        controller.dismiss(animated: true) { self.refresh() }
    }
}

// Own only the calendar content. The surrounding workspace keeps its navigation.
final class CalendarPanel: UIControl {
    let calendar = CalendarPlayground(style: .insetGrouped)

    override func didMoveToWindow() {
        super.didMoveToWindow()
        guard window != nil else {
            calendar.willMove(toParent: nil)
            calendar.view.removeFromSuperview()
            calendar.removeFromParent()
            return
        }
        var owner: UIResponder? = next
        while let current = owner, !(current is UIViewController) {
            owner = current.next
        }
        guard let parent = owner as? UIViewController, calendar.parent == nil else {
            return
        }
        calendar.availabilityChanged = { [weak self] in self?.sendActions(for: .valueChanged) }
        parent.addChild(calendar)
        calendar.view.frame = bounds
        calendar.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        addSubview(calendar.view)
        calendar.didMove(toParent: parent)
        calendar.refresh()
    }
}
