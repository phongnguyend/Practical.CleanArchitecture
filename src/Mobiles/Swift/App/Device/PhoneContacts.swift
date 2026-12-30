import Contacts
import ContactsUI
import UIKit

final class PhoneContacts: NSObject, CNContactViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
    private static let editor = PhoneContacts()
    private var onClose: ((String?) -> Void)?
    private weak var controller: UINavigationController?

    static func execute(_ request: String, completion: @escaping (String?) -> Void) {
        guard let args = try? JSONSerialization.jsonObject(with: Data(request.utf8)) as? [String: Any],
              let action = args["action"] as? String else {
            completion(nil)
            return
        }
        DispatchQueue.main.async {
            let store = CNContactStore()
            if action == "settings" {
                UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!)
                completion("{}")
                return
            }
            if action == "allow" {
                store.requestAccess(for: .contacts) { _, _ in
                    DispatchQueue.main.async { completion("{}") }
                }
                return
            }
            let status = CNContactStore.authorizationStatus(for: .contacts)
            var allowed = status == .authorized
            if #available(iOS 18.0, *), status == .limited {
                allowed = true
            }
            guard allowed else {
                completion(#"{"allowed":false}"#)
                return
            }
            if let scheme = ["call": "tel", "message": "sms", "email": "mailto"][action],
               let value = args["value"] as? String {
                var url = URLComponents()
                url.scheme = scheme
                url.path = value
                guard let address = url.url else {
                    completion(nil)
                    return
                }
                UIApplication.shared.open(address, options: [:]) { success in
                    completion(success ? "{}" : nil)
                }
                return
            }
            if action == "create" {
                editor.present(store, nil, completion)
                return
            }
            let keys = [CNContactViewController.descriptorForRequiredKeys()]
            DispatchQueue.global(qos: .userInitiated).async {
                do {
                    if action == "load" {
                        let json = try load(store)
                        DispatchQueue.main.async { completion(json) }
                        return
                    }
                    guard let id = args["id"] as? String, ["delete", "view", "edit"].contains(action) else {
                        DispatchQueue.main.async { completion(nil) }
                        return
                    }
                    let contact = try store.unifiedContact(withIdentifier: id, keysToFetch: keys)
                    if action == "delete" {
                        let save = CNSaveRequest()
                        save.delete(contact.mutableCopy() as! CNMutableContact)
                        try store.execute(save)
                        DispatchQueue.main.async { completion("{}") }
                    } else {
                        DispatchQueue.main.async { editor.present(store, contact, completion) }
                    }
                } catch {
                    DispatchQueue.main.async { completion(nil) }
                }
            }
        }
    }

    private static func load(_ store: CNContactStore) throws -> String? {
        let keys: [CNKeyDescriptor] = [
            CNContactFormatter.descriptorForRequiredKeys(for: .fullName),
            CNContactOrganizationNameKey as CNKeyDescriptor, CNContactPhoneNumbersKey as CNKeyDescriptor,
            CNContactEmailAddressesKey as CNKeyDescriptor
        ]
        let request = CNContactFetchRequest(keysToFetch: keys)
        request.sortOrder = .userDefault
        var items = [[String: Any]]()
        try store.enumerateContacts(with: request) { contact, _ in
            let phones = contact.phoneNumbers.map { $0.value.stringValue }
            let emails = contact.emailAddresses.map { $0.value as String }
            let name = CNContactFormatter.string(from: contact, style: .fullName) ?? phones.first ?? emails.first ?? "Unnamed"
            items.append(["id": contact.identifier, "name": name, "company": contact.organizationName,
                          "phones": phones, "emails": emails])
        }
        let result: [String: Any] = ["allowed": true, "items": items]
        return String(data: try JSONSerialization.data(withJSONObject: result), encoding: .utf8)
    }

    private func present(_ store: CNContactStore, _ contact: CNContact?, _ completion: @escaping (String?) -> Void) {
        let windows = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap { $0.windows }
        guard onClose == nil, var host = windows.first(where: { $0.isKeyWindow })?.rootViewController else {
            completion(nil)
            return
        }
        while let presented = host.presentedViewController {
            host = presented
        }
        if let transition = host.transitionCoordinator {
            let waiting = transition.animate(alongsideTransition: nil) { _ in
                self.present(store, contact, completion)
            }
            if waiting {
                return
            }
        }
        let view: CNContactViewController
        if let contact {
            view = CNContactViewController(for: contact)
            view.navigationItem.leftBarButtonItem = UIBarButtonItem(barButtonSystemItem: .done, target: self, action: #selector(close))
        } else {
            view = CNContactViewController(forNewContact: nil)
        }
        view.contactStore = store
        view.delegate = self
        view.allowsEditing = true
        view.allowsActions = true
        let navigation = UINavigationController(rootViewController: view)
        navigation.presentationController?.delegate = self
        onClose = completion
        controller = navigation
        host.present(navigation, animated: true)
    }

    func contactViewController(_ viewController: CNContactViewController, didCompleteWith contact: CNContact?) {
        close()
    }

    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
        finish()
    }

    @objc private func close() {
        controller?.dismiss(animated: true) { self.finish() }
    }

    private func finish() {
        let callback = onClose
        onClose = nil
        callback?("{}")
    }
}
