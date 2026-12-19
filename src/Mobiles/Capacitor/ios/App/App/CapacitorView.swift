import SwiftUI
import Capacitor

private final class CalendarBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(PhoneCalendarPlugin())
        bridge?.registerPluginInstance(PhoneContactsPlugin())
    }
}

@objc(PhoneCalendarPlugin)
final class PhoneCalendarPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PhoneCalendarPlugin"
    let jsName = "PhoneCalendar"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "layout", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "refresh", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "addEvent", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "close", returnType: CAPPluginReturnPromise)
    ]
    private var panel: CalendarPanel?

    @objc func layout(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let web = self.bridge?.webView, let host = web.superview else {
                call.reject("No active window.")
                return
            }
            let bounds = CGRect(x: call.getDouble("x") ?? 0, y: call.getDouble("y") ?? 0,
                                width: call.getDouble("width") ?? 0, height: call.getDouble("height") ?? 0)
            let panel = self.panel ?? CalendarPanel(frame: .zero)
            panel.frame = web.convert(bounds, to: host)
            panel.isHidden = call.getBool("hidden") ?? false
            panel.overrideUserInterfaceStyle = (call.getBool("dark") ?? false) ? .dark : .light
            if self.panel == nil {
                panel.addAction(UIAction { [weak self, weak panel] _ in
                    self?.notifyListeners("availability", data: ["writable": panel?.calendar.canAdd ?? false])
                }, for: .valueChanged)
                host.addSubview(panel)
                self.panel = panel
            }
            call.resolve()
        }
    }

    @objc func refresh(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.panel?.calendar.refresh()
            call.resolve()
        }
    }

    @objc func addEvent(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.panel?.calendar.create()
            call.resolve()
        }
    }

    @objc func close(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.panel?.removeFromSuperview()
            self.panel = nil
            call.resolve()
        }
    }
}

@objc(PhoneContactsPlugin)
final class PhoneContactsPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PhoneContactsPlugin"
    let jsName = "PhoneContacts"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "layout", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "refresh", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "addContact", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "close", returnType: CAPPluginReturnPromise)
    ]
    private var panel: ContactsPanel?

    @objc func layout(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let web = self.bridge?.webView, let host = web.superview else {
                call.reject("No active window.")
                return
            }
            let bounds = CGRect(x: call.getDouble("x") ?? 0, y: call.getDouble("y") ?? 0,
                                width: call.getDouble("width") ?? 0, height: call.getDouble("height") ?? 0)
            let panel = self.panel ?? ContactsPanel(frame: .zero)
            panel.frame = web.convert(bounds, to: host)
            panel.isHidden = call.getBool("hidden") ?? false
            panel.overrideUserInterfaceStyle = (call.getBool("dark") ?? false) ? .dark : .light
            if self.panel == nil {
                panel.addAction(UIAction { [weak self, weak panel] _ in
                    self?.notifyListeners("availability", data: ["writable": panel?.canAdd ?? false])
                }, for: .valueChanged)
                host.addSubview(panel)
                self.panel = panel
            }
            call.resolve()
        }
    }

    @objc func refresh(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.panel?.refresh()
            call.resolve()
        }
    }

    @objc func addContact(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.panel?.create()
            call.resolve()
        }
    }

    @objc func close(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.panel?.removeFromSuperview()
            self.panel = nil
            call.resolve()
        }
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        CalendarBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
