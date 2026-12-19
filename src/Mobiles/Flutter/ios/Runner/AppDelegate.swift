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
    registrar.register(CalendarFactory(messenger: registrar.messenger()), withId: "classifiedads/calendar")
    registrar.register(ContactsFactory(messenger: registrar.messenger()), withId: "classifiedads/contacts")
  }
}

private final class CalendarFactory: NSObject, FlutterPlatformViewFactory {
  let messenger: FlutterBinaryMessenger

  init(messenger: FlutterBinaryMessenger) {
    self.messenger = messenger
  }

  func createArgsCodec() -> FlutterMessageCodec & NSObjectProtocol {
    FlutterStandardMessageCodec.sharedInstance()
  }

  func create(withFrame frame: CGRect, viewIdentifier id: Int64, arguments args: Any?) -> FlutterPlatformView {
    CalendarPlatformView(frame: frame, id: id, dark: args as? Bool ?? false, messenger: messenger)
  }
}

private final class CalendarPlatformView: NSObject, FlutterPlatformView {
  let panel: CalendarPanel
  let channel: FlutterMethodChannel

  init(frame: CGRect, id: Int64, dark: Bool, messenger: FlutterBinaryMessenger) {
    panel = CalendarPanel(frame: frame)
    channel = FlutterMethodChannel(name: "classifiedads/calendar/\(id)", binaryMessenger: messenger)
    super.init()
    panel.overrideUserInterfaceStyle = dark ? .dark : .light
    panel.addAction(UIAction { [weak self] _ in
      self?.channel.invokeMethod("availability", arguments: self?.panel.calendar.canAdd)
    }, for: .valueChanged)
    channel.setMethodCallHandler { [weak self] call, result in
      switch call.method {
      case "canAdd":
        result(self?.panel.calendar.canAdd)
      case "refresh":
        self?.panel.calendar.refresh()
        result(nil)
      case "add":
        self?.panel.calendar.create()
        result(nil)
      default:
        result(FlutterMethodNotImplemented)
      }
    }
  }

  deinit {
    channel.setMethodCallHandler(nil)
  }

  func view() -> UIView {
    panel
  }
}

private final class ContactsFactory: NSObject, FlutterPlatformViewFactory {
  let messenger: FlutterBinaryMessenger

  init(messenger: FlutterBinaryMessenger) {
    self.messenger = messenger
  }

  func createArgsCodec() -> FlutterMessageCodec & NSObjectProtocol {
    FlutterStandardMessageCodec.sharedInstance()
  }

  func create(withFrame frame: CGRect, viewIdentifier id: Int64, arguments args: Any?) -> FlutterPlatformView {
    ContactsPlatformView(frame: frame, id: id, dark: args as? Bool ?? false, messenger: messenger)
  }
}

private final class ContactsPlatformView: NSObject, FlutterPlatformView {
  let panel: ContactsPanel
  let channel: FlutterMethodChannel

  init(frame: CGRect, id: Int64, dark: Bool, messenger: FlutterBinaryMessenger) {
    panel = ContactsPanel(frame: frame)
    channel = FlutterMethodChannel(name: "classifiedads/contacts/\(id)", binaryMessenger: messenger)
    super.init()
    panel.overrideUserInterfaceStyle = dark ? .dark : .light
    panel.addAction(UIAction { [weak self] _ in
      self?.channel.invokeMethod("availability", arguments: self?.panel.canAdd)
    }, for: .valueChanged)
    channel.setMethodCallHandler { [weak self] call, result in
      switch call.method {
      case "canAdd":
        result(self?.panel.canAdd)
      case "refresh":
        self?.panel.refresh()
        result(nil)
      case "add":
        self?.panel.create()
        result(nil)
      default:
        result(FlutterMethodNotImplemented)
      }
    }
  }

  deinit {
    channel.setMethodCallHandler(nil)
  }

  func view() -> UIView {
    panel
  }
}
