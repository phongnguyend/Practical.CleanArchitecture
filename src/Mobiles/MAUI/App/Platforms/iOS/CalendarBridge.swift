import UIKit

@_cdecl("ClassifiedAdsCreateCalendar")
public func createCalendar() -> UnsafeMutableRawPointer {
    Unmanaged.passRetained(CalendarPanel(frame: .zero)).toOpaque()
}

private func calendar(_ handle: UnsafeMutableRawPointer) -> CalendarPlayground {
    Unmanaged<CalendarPanel>.fromOpaque(handle).takeUnretainedValue().calendar
}

@_cdecl("ClassifiedAdsRefreshCalendar")
public func refreshCalendar(_ handle: UnsafeMutableRawPointer) {
    calendar(handle).refresh()
}

@_cdecl("ClassifiedAdsAddEvent")
public func addEvent(_ handle: UnsafeMutableRawPointer) {
    calendar(handle).create()
}

@_cdecl("ClassifiedAdsCanAddEvent")
public func canAddEvent(_ handle: UnsafeMutableRawPointer) -> Int32 {
    calendar(handle).canAdd ? 1 : 0
}
