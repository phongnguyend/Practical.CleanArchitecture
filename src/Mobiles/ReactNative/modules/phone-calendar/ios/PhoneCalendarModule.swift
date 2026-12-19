import ExpoModulesCore

public final class PhoneCalendarModule: Module {
    public func definition() -> ModuleDefinition {
        Name("PhoneCalendar")
        AsyncFunction("execute") { (request: String, promise: Promise) in
            PhoneCalendar.execute(request) { json in
                if let json {
                    promise.resolve(json)
                } else {
                    promise.reject("DEVICE", "Could not complete the request.")
                }
            }
        }
    }
}
