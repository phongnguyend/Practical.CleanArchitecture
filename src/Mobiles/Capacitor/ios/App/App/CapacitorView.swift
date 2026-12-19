import SwiftUI
import Capacitor

private final class DeviceBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(PhoneCalendarPlugin())
        bridge?.registerPluginInstance(PhoneContactsPlugin())
        bridge?.registerPluginInstance(PhoneMediaPlugin())
    }
}

@objc(PhoneCalendarPlugin)
final class PhoneCalendarPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PhoneCalendarPlugin"
    let jsName = "PhoneCalendar"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "execute", returnType: CAPPluginReturnPromise)]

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

@objc(PhoneMediaPlugin)
final class PhoneMediaPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PhoneMediaPlugin"
    let jsName = "PhoneMedia"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise)]

    @objc func open(_ call: CAPPluginCall) {
        call.resolve(["state": PhoneMedia.execute(call.getString("tool") ?? "")])
    }
}

@objc(PhoneContactsPlugin)
final class PhoneContactsPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PhoneContactsPlugin"
    let jsName = "PhoneContacts"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "execute", returnType: CAPPluginReturnPromise)]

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
