import Contacts
import ContactsUI
import UIKit

final class ContactsPanel: UIControl, UITableViewDelegate, UITableViewDataSource, UISearchBarDelegate, CNContactViewControllerDelegate {
    private let store = CNContactStore()
    private let queue = DispatchQueue(label: "classifiedads.contacts", qos: .userInitiated)
    private let search = UISearchBar()
    private let filters = UIStackView()
    private var selectedFilter = 0
    private let summary = UILabel()
    private let table = UITableView(frame: .zero, style: .plain)
    private let access = UIButton(type: .system)
    private var people: [CNContact] = []
    private var visible: [CNContact] = []
    private var generation = 0

    var canAdd: Bool {
        let status = CNContactStore.authorizationStatus(for: .contacts)
        if #available(iOS 18.0, *), status == .limited {
            return true
        }
        return status == .authorized
    }

    override init(frame: CGRect) {
        super.init(frame: frame)
        search.searchBarStyle = .minimal
        search.placeholder = "Search name, phone or email"
        search.delegate = self
        filters.distribution = .fillEqually
        filters.spacing = 8
        let options = [("All", "person.2"), ("Phone", "phone"), ("Email", "envelope")]
        for (index, option) in options.enumerated() {
            var config = UIButton.Configuration.filled()
            config.title = option.0
            config.image = UIImage(systemName: option.1)
            config.preferredSymbolConfigurationForImage = UIImage.SymbolConfiguration(pointSize: 15)
            config.imagePadding = 6
            config.contentInsets = NSDirectionalEdgeInsets(top: 0, leading: 4, bottom: 0, trailing: 4)
            let button = UIButton(configuration: config)
            button.titleLabel?.adjustsFontSizeToFitWidth = true
            button.titleLabel?.numberOfLines = 1
            button.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
            button.configurationUpdateHandler = { button in
                button.configuration?.baseBackgroundColor = button.isSelected ? .systemIndigo : .secondarySystemBackground
                button.configuration?.baseForegroundColor = button.isSelected ? .white : .label
            }
            button.isSelected = index == selectedFilter
            button.addAction(UIAction { [weak self] _ in
                guard let self else {
                    return
                }
                self.selectedFilter = index
                for (position, child) in self.filters.arrangedSubviews.enumerated() {
                    (child as? UIButton)?.isSelected = position == index
                }
                self.filterContacts()
            }, for: .touchUpInside)
            filters.addArrangedSubview(button)
        }
        summary.font = .preferredFont(forTextStyle: .subheadline)
        summary.textColor = .secondaryLabel
        summary.numberOfLines = 0
        summary.setContentCompressionResistancePriority(.required, for: .vertical)
        table.delegate = self
        table.dataSource = self
        table.keyboardDismissMode = .onDrag
        table.contentInset.bottom = 84
        table.backgroundColor = .clear
        table.rowHeight = UITableView.automaticDimension
        table.estimatedRowHeight = 68
        access.configuration = .filled()
        access.addAction(UIAction { [weak self] _ in self?.requestAccess() }, for: .touchUpInside)
        let stack = UIStackView(arrangedSubviews: [search, filters, summary, access, table])
        stack.axis = .vertical
        stack.spacing = 12
        stack.translatesAutoresizingMaskIntoConstraints = false
        addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: trailingAnchor),
            stack.topAnchor.constraint(equalTo: topAnchor),
            stack.bottomAnchor.constraint(equalTo: bottomAnchor)
        ])
        NotificationCenter.default.addObserver(self, selector: #selector(refresh),
            name: UIApplication.didBecomeActiveNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(refresh),
            name: .CNContactStoreDidChange, object: nil)
    }

    required init?(coder: NSCoder) {
        return nil
    }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        if window != nil {
            DispatchQueue.main.async { [weak self] in self?.refresh() }
        } else {
            generation += 1
            people.removeAll()
            visible.removeAll()
            table.reloadData()
        }
    }

    private func requestAccess() {
        if CNContactStore.authorizationStatus(for: .contacts) == .notDetermined {
            store.requestAccess(for: .contacts) { [weak self] _, _ in
                DispatchQueue.main.async { self?.refresh() }
            }
        } else if let settings = URL(string: UIApplication.openSettingsURLString) {
            UIApplication.shared.open(settings)
        }
    }

    @objc func refresh() {
        if !Thread.isMainThread {
            DispatchQueue.main.async { [weak self] in self?.refresh() }
            return
        }
        guard window != nil else {
            return
        }
        generation += 1
        let request = generation
        let allowed = canAdd
        search.isHidden = !allowed
        filters.isHidden = !allowed
        access.isHidden = allowed
        sendActions(for: .valueChanged)
        guard allowed else {
            people.removeAll()
            visible.removeAll()
            table.reloadData()
            summary.text = "Allow access to browse and manage device contacts. Changes may sync with linked accounts."
            let ask = CNContactStore.authorizationStatus(for: .contacts) == .notDetermined
            access.setTitle(ask ? "Allow contacts access" : "Open settings", for: .normal)
            return
        }
        summary.text = "Loading contacts..."
        queue.async { [weak self] in
            guard let self else {
                return
            }
            let keys: [CNKeyDescriptor] = [
                CNContactFormatter.descriptorForRequiredKeys(for: .fullName),
                CNContactOrganizationNameKey as CNKeyDescriptor,
                CNContactPhoneNumbersKey as CNKeyDescriptor,
                CNContactEmailAddressesKey as CNKeyDescriptor
            ]
            let fetch = CNContactFetchRequest(keysToFetch: keys)
            fetch.sortOrder = .userDefault
            do {
                var result: [CNContact] = []
                try self.store.enumerateContacts(with: fetch) { contact, _ in
                    result.append(contact)
                }
                DispatchQueue.main.async { [result] in
                    if request == self.generation && self.canAdd {
                        self.people = result
                        self.filterContacts()
                    }
                }
            } catch {
                DispatchQueue.main.async {
                    if request == self.generation {
                        self.people = []
                        self.filterContacts()
                        self.summary.text = "Could not load contacts. Check permissions and refresh."
                    }
                }
            }
        }
    }

    private func title(_ person: CNContact) -> String {
        CNContactFormatter.string(from: person, style: .fullName)
            ?? (person.organizationName.isEmpty ? "Unnamed contact" : person.organizationName)
    }

    func searchBar(_ searchBar: UISearchBar, textDidChange searchText: String) {
        filterContacts()
    }

    func searchBarSearchButtonClicked(_ searchBar: UISearchBar) {
        searchBar.resignFirstResponder()
    }

    private func filterContacts() {
        let term = (search.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let digits = term.filter { $0.isNumber }
        visible = people.filter { person in
            if selectedFilter == 1 && person.phoneNumbers.isEmpty {
                return false
            }
            if selectedFilter == 2 && person.emailAddresses.isEmpty {
                return false
            }
            return term.isEmpty || title(person).localizedStandardContains(term)
                || person.organizationName.localizedStandardContains(term)
                || person.emailAddresses.contains { ($0.value as String).localizedStandardContains(term) }
                || person.phoneNumbers.contains { number in
                    !digits.isEmpty && !term.contains(where: { $0.isLetter })
                        && number.value.stringValue.filter { $0.isNumber }.contains(digits)
                }
        }
        summary.text = visible.isEmpty
            ? (people.isEmpty ? "No contacts yet." : "No matching contacts.")
            : "\(visible.count) \(visible.count == 1 ? "contact" : "contacts")"
        table.reloadData()
    }

    func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int {
        visible.count
    }

    func tableView(_ tableView: UITableView, cellForRowAt indexPath: IndexPath) -> UITableViewCell {
        let cell = tableView.dequeueReusableCell(withIdentifier: "contact")
            ?? UITableViewCell(style: .subtitle, reuseIdentifier: "contact")
        let person = visible[indexPath.row]
        var content = cell.defaultContentConfiguration()
        content.text = title(person)
        content.secondaryText = person.phoneNumbers.first?.value.stringValue
            ?? person.emailAddresses.first.map { $0.value as String } ?? person.organizationName
        content.secondaryTextProperties.color = .secondaryLabel
        content.image = UIImage(systemName: "person.crop.circle.fill")
        content.imageProperties.preferredSymbolConfiguration = UIImage.SymbolConfiguration(pointSize: 32)
        content.imageProperties.tintColor = .systemIndigo
        cell.contentConfiguration = content
        cell.accessoryType = .disclosureIndicator
        return cell
    }

    private var host: UIViewController? {
        var responder: UIResponder? = self
        while let current = responder {
            if let controller = current as? UIViewController {
                return controller
            }
            responder = current.next
        }
        return nil
    }

    func create() {
        if canAdd {
            presentContact(CNContactViewController(forNewContact: nil))
        }
    }

    func tableView(_ tableView: UITableView, didSelectRowAt indexPath: IndexPath) {
        tableView.deselectRow(at: indexPath, animated: true)
        do {
            let contact = try store.unifiedContact(withIdentifier: visible[indexPath.row].identifier,
                keysToFetch: [CNContactViewController.descriptorForRequiredKeys()])
            let controller = CNContactViewController(for: contact)
            controller.navigationItem.leftBarButtonItem = UIBarButtonItem(barButtonSystemItem: .close,
                target: self, action: #selector(closeDetails))
            presentContact(controller)
        } catch {
            showError("Unable to open this contact.")
        }
    }

    private func presentContact(_ controller: CNContactViewController) {
        endEditing(true)
        controller.contactStore = store
        controller.delegate = self
        controller.allowsEditing = true
        controller.allowsActions = true
        host?.present(UINavigationController(rootViewController: controller), animated: true)
    }

    @objc private func closeDetails() {
        host?.dismiss(animated: true)
        refresh()
    }

    func contactViewController(_ viewController: CNContactViewController, didCompleteWith contact: CNContact?) {
        closeDetails()
    }

    func tableView(_ tableView: UITableView, trailingSwipeActionsConfigurationForRowAt indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        let person = visible[indexPath.row]
        let delete = UIContextualAction(style: .destructive, title: "Delete") { [weak self] _, _, finish in
            finish(false)
            self?.confirmDelete(person)
        }
        let actions = UISwipeActionsConfiguration(actions: [delete])
        actions.performsFirstActionWithFullSwipe = false
        return actions
    }

    private func confirmDelete(_ person: CNContact) {
        let prompt = UIAlertController(title: "Delete contact?",
            message: "Delete \(title(person)) from this phone and linked accounts? This may sync to other devices.",
            preferredStyle: .alert)
        prompt.addAction(UIAlertAction(title: "Cancel", style: .cancel))
        prompt.addAction(UIAlertAction(title: "Delete", style: .destructive) { [weak self] _ in
            guard let self, let contact = person.mutableCopy() as? CNMutableContact else {
                return
            }
            self.queue.async {
                do {
                    let save = CNSaveRequest()
                    save.delete(contact)
                    try self.store.execute(save)
                    DispatchQueue.main.async { self.refresh() }
                } catch {
                    DispatchQueue.main.async { self.showError("Could not delete this contact.") }
                }
            }
        })
        host?.present(prompt, animated: true)
    }

    private func showError(_ message: String) {
        let alert = UIAlertController(title: "Contacts", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Close", style: .default))
        host?.present(alert, animated: true)
    }
}
