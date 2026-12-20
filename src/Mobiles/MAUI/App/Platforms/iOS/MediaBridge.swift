import Foundation

@_cdecl("ClassifiedAdsMedia")
public func executeMedia(_ tool: UnsafePointer<CChar>) -> UnsafeMutablePointer<CChar>? {
    strdup(PhoneMedia.execute(String(cString: tool)))
}
