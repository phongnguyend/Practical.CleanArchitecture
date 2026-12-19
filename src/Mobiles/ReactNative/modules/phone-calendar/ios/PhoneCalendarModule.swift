import ExpoModulesCore
import UIKit

public class PhoneCalendarModule: Module {
    public func definition() -> ModuleDefinition {
        Name("PhoneCalendar")
        View(PhoneCalendarView.self) {
            Events("onAvailabilityChange")
            AsyncFunction("refresh") { (view: PhoneCalendarView) in
                view.panel.calendar.refresh()
            }
            AsyncFunction("addEvent") { (view: PhoneCalendarView) in
                view.panel.calendar.create()
            }
            Prop("dark") { (view: PhoneCalendarView, dark: Bool) in
                view.overrideUserInterfaceStyle = dark ? .dark : .light
            }
        }
    }
}

final class PhoneCalendarView: ExpoView {
    let onAvailabilityChange = EventDispatcher()

    let panel = CalendarPanel(frame: .zero)

    required init(appContext: AppContext? = nil) {
        super.init(appContext: appContext)
        panel.frame = bounds
        panel.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        panel.addAction(UIAction { [weak self] _ in self?.onAvailabilityChange(["writable": self?.panel.calendar.canAdd ?? false]) }, for: .valueChanged)
        addSubview(panel)
    }
}
