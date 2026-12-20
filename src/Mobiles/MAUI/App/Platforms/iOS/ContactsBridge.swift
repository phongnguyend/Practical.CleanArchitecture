import Foundation

@_cdecl("ClassifiedAdsContacts")
public func executeContacts(_ request: UnsafePointer<CChar>, _ context: UnsafeMutableRawPointer,
                            _ callback: @escaping @convention(c) (UnsafeMutableRawPointer, UnsafePointer<CChar>?) -> Void) {
    PhoneContacts.execute(String(cString: request)) { json in
        if let json {
            json.withCString { callback(context, $0) }
        } else {
            callback(context, nil)
        }
    }
}
