import UIKit

@_cdecl("ClassifiedAdsCreateContacts")
public func createContacts() -> UnsafeMutableRawPointer {
    Unmanaged.passRetained(ContactsPanel(frame: .zero)).toOpaque()
}

private func contacts(_ handle: UnsafeMutableRawPointer) -> ContactsPanel {
    Unmanaged<ContactsPanel>.fromOpaque(handle).takeUnretainedValue()
}

@_cdecl("ClassifiedAdsRefreshContacts")
public func refreshContacts(_ handle: UnsafeMutableRawPointer) {
    contacts(handle).refresh()
}

@_cdecl("ClassifiedAdsAddContact")
public func addContact(_ handle: UnsafeMutableRawPointer) {
    contacts(handle).create()
}

@_cdecl("ClassifiedAdsCanAddContact")
public func canAddContact(_ handle: UnsafeMutableRawPointer) -> Int32 {
    contacts(handle).canAdd ? 1 : 0
}
