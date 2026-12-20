import ExpoModulesCore

public final class PhoneMediaModule: Module {
    public func definition() -> ModuleDefinition {
        Name("PhoneMedia")
        AsyncFunction("open") { (tool: String) in
            return PhoneMedia.execute(tool)
        }
    }
}
