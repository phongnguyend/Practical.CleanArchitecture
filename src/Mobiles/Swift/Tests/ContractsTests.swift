import XCTest
@testable import ClassifiedAds

final class ContractsTests: XCTestCase {
    func testConfigurationEntriesAreScopedToTheirGroup() {
        XCTAssertEqual(Resource.entries.path(group: "abc", page: 1), "configurationgroups/abc/entries")
        XCTAssertEqual(Resource.groups.permission, "GetConfigurationEntries")
        XCTAssertEqual(Resource.groups.path(group: "", page: 1), "configurationgroups")
        XCTAssertThrowsError(try Resource.entries.validate(["value": "unassigned"]))
        XCTAssertNoThrow(try Resource.entries.validate(["key": "Sample", "value": "test"]))
    }

    func testAuditPagingAndSectionPermissions() {
        XCTAssertEqual(Resource.audit.rawValue, "Audit logs")
        XCTAssertEqual(Resource.audit.path(group: "", page: 3), "auditlogentries/paged?page=3&pageSize=5")
        XCTAssertEqual(Resource.audit.permission, "GetAuditLogs")
        XCTAssertEqual(Resource.users.permission, "GetUsers")
        XCTAssertEqual(Resource.roles.permission, "GetRoles")
        XCTAssertEqual(Resource.products.permission, "GetProducts")
        XCTAssertEqual(Resource.files.permission, "GetFiles")
    }

    func testRequiredMessagesMatchSharedFlows() {
        for (resource, name) in [(Resource.products, "Name"), (.users, "Username"), (.roles, "Name"),
                                 (.groups, "Group name"), (.entries, "Key"), (.files, "Name")] {
            XCTAssertThrowsError(try resource.validate([:])) { error in
                XCTAssertEqual(error.localizedDescription, name + " is required.")
            }
        }
    }

    func testProductContract() {
        var product = ["name": "Phone", "code": "PHONE", "description": "A device"]
        XCTAssertNoThrow(try Resource.products.validate(product))
        product["code"] = String(repeating: "x", count: 11)
        XCTAssertThrowsError(try Resource.products.validate(product))
        product["code"] = "P"
        product["description"] = "   "
        XCTAssertThrowsError(try Resource.products.validate(product))
    }

    func testNotificationRoutes() {
        XCTAssertEqual(Channel.inbox.path, "notifications/playgrounds/inapp")
        XCTAssertEqual(Channel.web.path, "notifications/playgrounds/webpush")
        XCTAssertEqual(Channel.mobile.path, "notifications/playground")
        XCTAssertEqual(Channel.sms.path, "notifications/playgrounds/sms")
        XCTAssertEqual(Channel.email.path, "notifications/playgrounds/email")
        XCTAssertFalse(Channel.sms.personal)
        XCTAssertFalse(Channel.email.personal)
    }

    func testNullValuesAndMissingPages() {
        let row: Row = ["readAt": NSNull(), "items": [["name": "Test"]]]
        XCTAssertEqual(row.string("readAt"), "")
        XCTAssertEqual(row.rows().first?.string("name"), "Test")
        XCTAssertTrue(row.rows("absent").isEmpty)
    }
}
