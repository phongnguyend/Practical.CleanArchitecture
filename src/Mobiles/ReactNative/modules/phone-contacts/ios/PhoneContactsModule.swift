import ExpoModulesCore

public final class PhoneContactsModule: Module {
    public func definition() -> ModuleDefinition {
        Name("PhoneContacts")
        AsyncFunction("execute") { (request: String, promise: Promise) in
            PhoneContacts.execute(request) { json in
                if let json {
                    promise.resolve(json)
                } else {
                    promise.reject("DEVICE", "Could not complete the request.")
                }
            }
        }
    }
}
