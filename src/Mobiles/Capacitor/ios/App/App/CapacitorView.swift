import SwiftUI
import Capacitor

private final class DeviceBridgeViewController: CAPBridgeViewController {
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
    let pluginMethods = [CAPPluginMethod(name: "execute", returnType: CAPPluginReturnPromise)]

    @objc func execute(_ call: CAPPluginCall) {
        PhoneCalendar.execute(call.getString("json") ?? "") { json in
            if let json {
                call.resolve(["json": json])
            } else {
                call.reject("Could not complete the request.")
            }
        }
    }
}

@objc(PhoneContactsPlugin)
final class PhoneContactsPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PhoneContactsPlugin"
    let jsName = "PhoneContacts"
    let pluginMethods = [CAPPluginMethod(name: "execute", returnType: CAPPluginReturnPromise)]

    @objc func execute(_ call: CAPPluginCall) {
        PhoneContacts.execute(call.getString("json") ?? "") { json in
            if let json {
                call.resolve(["json": json])
            } else {
                call.reject("Could not complete the request.")
            }
        }
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        DeviceBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
