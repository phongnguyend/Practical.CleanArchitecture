import ExpoModulesCore
import UIKit

public class PhoneContactsModule: Module {
    public func definition() -> ModuleDefinition {
        Name("PhoneContacts")
        View(PhoneContactsView.self) {
            Events("onAvailabilityChange")
            AsyncFunction("refresh") { (view: PhoneContactsView) in
                view.panel.refresh()
            }
            AsyncFunction("addContact") { (view: PhoneContactsView) in
                view.panel.create()
            }
            Prop("dark") { (view: PhoneContactsView, dark: Bool) in
                view.overrideUserInterfaceStyle = dark ? .dark : .light
            }
        }
    }
}

final class PhoneContactsView: ExpoView {
    let onAvailabilityChange = EventDispatcher()

    let panel = ContactsPanel(frame: .zero)

    required init(appContext: AppContext? = nil) {
        super.init(appContext: appContext)
        panel.frame = bounds
        panel.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        panel.addAction(UIAction { [weak self] _ in self?.onAvailabilityChange(["writable": self?.panel.canAdd ?? false]) }, for: .valueChanged)
        addSubview(panel)
    }
}
