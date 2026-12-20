import Foundation

@_cdecl("ClassifiedAdsCalendar")
public func executeCalendar(_ request: UnsafePointer<CChar>, _ context: UnsafeMutableRawPointer,
                            _ callback: @escaping @convention(c) (UnsafeMutableRawPointer, UnsafePointer<CChar>?) -> Void) {
    PhoneCalendar.execute(String(cString: request)) { json in
        if let json {
            json.withCString { callback(context, $0) }
        } else {
            callback(context, nil)
        }
    }
}
