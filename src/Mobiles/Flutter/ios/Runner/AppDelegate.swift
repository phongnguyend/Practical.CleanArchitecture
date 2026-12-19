import Flutter
import UIKit

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    guard let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "PhoneCalendar") else {
      return
    }
    let media = FlutterMethodChannel(name: "classifiedads/media", binaryMessenger: registrar.messenger())
    media.setMethodCallHandler { call, result in
      result(PhoneMedia.execute(call.arguments as? String ?? ""))
    }
    for name in ["calendar", "contacts"] {
      let channel = FlutterMethodChannel(name: "classifiedads/" + name, binaryMessenger: registrar.messenger())
      channel.setMethodCallHandler { call, result in
        let execute = name == "calendar" ? PhoneCalendar.execute : PhoneContacts.execute
        execute(call.arguments as? String ?? "") { json in
          if let json {
            result(json)
          } else {
            result(FlutterError(code: "device", message: "Request failed", details: nil))
          }
        }
      }
    }
  }
}
