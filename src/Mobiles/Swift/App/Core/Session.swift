import AppAuth
import LocalAuthentication
import SwiftUI

typealias Row = [String: Any]

extension Dictionary where Key == String, Value == Any {
    func string(_ key: String) -> String {
        guard let value = self[key], !(value is NSNull) else {
            return ""
        }
        return String(describing: value)
    }

    func rows(_ key: String = "items") -> [Row] {
        self[key] as? [Row] ?? []
    }
}

struct Problem: LocalizedError {
    let message: String
    var errorDescription: String? { message }
    init(_ message: String) {
        self.message = message
    }
}

enum Vault {
    static let query: Row = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "com.classifiedads.mobile.swift",
        kSecAttrAccount as String: "session"
    ]

    static func load() -> OIDAuthState? {
        var request = query
        request[kSecReturnData as String] = true
        var item: CFTypeRef?
        guard SecItemCopyMatching(request as CFDictionary, &item) == errSecSuccess,
              let data = item as? Data else {
            return nil
        }
        return try? NSKeyedUnarchiver.unarchivedObject(ofClass: OIDAuthState.self, from: data)
    }

    static func save(_ state: OIDAuthState?) throws {
        guard let state else {
            SecItemDelete(query as CFDictionary)
            return
        }
        let data = try NSKeyedArchiver.archivedData(withRootObject: state, requiringSecureCoding: true)
        let attributes: Row = [kSecValueData as String: data,
                               kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly]
        var result = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
        if result == errSecItemNotFound {
            result = SecItemAdd(query.merging(attributes) { _, new in new } as CFDictionary, nil)
        }
        if result != errSecSuccess {
            throw Problem("Could not save your session in Keychain.")
        }
    }
}

@MainActor
final class Session: ObservableObject {
    @Published var auth: OIDAuthState?
    @Published var locked = UserDefaults.standard.bool(forKey: "biometric")
    @Published var expired = false
    @Published var busy = false
    @Published var scrolling = false
    private var restoreChrome: Task<Void, Never>?

    func scrolled() {
        if !scrolling {
            scrolling = true
        }
        restoreChrome?.cancel()
        restoreChrome = Task {
            try? await Task.sleep(for: .milliseconds(650))
            if !Task.isCancelled {
                scrolling = false
            }
        }
    }

    @Published var error: String?
    @Published var permissions = Set<String>()
    @Published var unread = 0
    @Published var refreshStatus = "Waiting"
    @Published var started: Date?
    @Published var finished: Date?
    @Published var connection = "Disconnected"
    @Published var toast: String?
    @Published var section = "Home"
    @Published var identity = UUID()
    private var browser: OIDExternalUserAgentSession?
    var syncingPush = false
    private var countTask: Task<Void, Never>?
    static let interval: Duration = .seconds(30)
    let api = URL(string: "https://localhost:44312/api/")!
    let issuer = URL(string: "https://localhost:44367")!

    init() {
        if !locked {
            auth = Vault.load()
        }
    }

    func perform(_ action: @escaping @MainActor () async throws -> Void) {
        Task {
            do {
                try await action()
            } catch {
                if !Task.isCancelled && !expired {
                    self.error = error.localizedDescription
                }
            }
        }
    }

    func unlock(enable: Bool = false) async throws {
        let valid = try await LAContext().evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics,
                                                         localizedReason: "Unlock Classified Ads")
        guard valid else {
            return
        }
        if enable {
            UserDefaults.standard.set(true, forKey: "biometric")
        } else {
            auth = Vault.load()
            locked = false
        }
    }

    func login() {
        guard !busy, let presenter = UIApplication.shared.connectedScenes.compactMap({ ($0 as? UIWindowScene)?.keyWindow?.rootViewController }).first else {
            return
        }
        busy = true
        OIDAuthorizationService.discoverConfiguration(forIssuer: issuer) { config, failure in
            guard let config else {
                self.busy = false
                self.error = failure?.localizedDescription
                return
            }
            let request = OIDAuthorizationRequest(configuration: config, clientId: "ClassifiedAds.Mobile.Swift",
                clientSecret: nil, scopes: ["openid", "profile", "offline_access", "ClassifiedAds.WebAPI"],
                redirectURL: URL(string: "classifiedads.swift:/oauthredirect")!, responseType: OIDResponseTypeCode,
                additionalParameters: ["prompt": "login"])
            self.browser = OIDAuthState.authState(byPresenting: request, presenting: presenter) { state, failure in
                self.busy = false
                self.browser = nil
                guard let state else {
                    self.error = failure?.localizedDescription
                    return
                }
                do {
                    try Vault.save(state)
                    self.reset()
                    self.auth = state
                    self.locked = false
                    UserDefaults.standard.set(false, forKey: "biometric")
                } catch {
                    self.error = error.localizedDescription
                }
            }
        }
    }

    func reset() {
        countTask?.cancel()
        countTask = nil
        restoreChrome?.cancel()
        scrolling = false
        started = nil
        finished = nil
        refreshStatus = "Waiting"
        connection = "Disconnected"
        permissions.removeAll()
        unread = 0
        expired = false
        section = "Home"
        toast = nil
        auth = nil
        identity = UUID()
    }

    func resume(_ url: URL) {
        if browser?.resumeExternalUserAgentFlow(with: url) == true {
            browser = nil
        }
    }

    func logout() async {
        let state = auth
        try? await disablePush()
        reset()
        try? Vault.save(nil)
        UserDefaults.standard.set(false, forKey: "biometric")
        guard let state, let hint = state.lastTokenResponse?.idToken,
              let presenter = UIApplication.shared.connectedScenes.compactMap({ ($0 as? UIWindowScene)?.keyWindow?.rootViewController }).first,
              let agent = OIDExternalUserAgentIOS(presenting: presenter) else {
            return
        }
        let request = OIDEndSessionRequest(configuration: state.lastAuthorizationResponse.request.configuration,
            idTokenHint: hint, postLogoutRedirectURL: URL(string: "classifiedads.swift:/logout")!, additionalParameters: nil)
        browser = OIDAuthorizationService.present(request, externalUserAgent: agent) { _, _ in
            self.browser = nil
        }
    }

    func token() async throws -> String {
        guard let state = auth else {
            throw CancellationError()
        }
        return try await withCheckedThrowingContinuation { continuation in
            state.performAction { access, _, _ in
                guard self.auth === state else {
                    continuation.resume(throwing: CancellationError())
                    return
                }
                if let access {
                    do {
                        try Vault.save(state)
                        continuation.resume(returning: access)
                    } catch {
                        continuation.resume(throwing: error)
                    }
                } else {
                    self.expired = true
                    continuation.resume(throwing: Problem("Sign in again."))
                }
            }
        }
    }

    func data(_ path: String, _ method: String = "GET", body: Data? = nil, type: String = "application/json") async throws -> Data {
        let generation = identity
        guard let url = URL(string: path, relativeTo: api), url.absoluteString.hasPrefix(api.absoluteString) else {
            throw Problem("Invalid request.")
        }
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.httpBody = body
        request.setValue(type, forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer " + (try await token()), forHTTPHeaderField: "Authorization")
        let (bytes, response) = try await URLSession.shared.data(for: request)
        guard generation == identity else {
            throw CancellationError()
        }
        let code = (response as? HTTPURLResponse)?.statusCode ?? 0
        if code == 401 {
            expired = true
        }
        guard (200...299).contains(code) else {
            let problem = try? JSONSerialization.jsonObject(with: bytes) as? Row
            throw Problem(problem?["title"] as? String ?? "Request failed (\(code)).")
        }
        return bytes
    }

    @discardableResult
    func request(_ path: String, _ method: String = "GET", _ payload: Row? = nil) async throws -> Row {
        let bytes = try await data(path, method, body: try payload.map { try JSONSerialization.data(withJSONObject: $0) })
        if bytes.isEmpty {
            return [:]
        }
        let result = try JSONSerialization.jsonObject(with: bytes, options: .fragmentsAllowed)
        return result as? Row ?? ["items": result]
    }

    func refreshCount(timer: Bool = false) {
        if timer && countTask != nil {
            return
        }
        countTask?.cancel()
        started = Date()
        finished = nil
        refreshStatus = "Refreshing"
        countTask = Task {
            do {
                let result = try await request("notifications/unread-count")
                try Task.checkCancellation()
                unread = result["unreadCount"] as? Int ?? 0
                refreshStatus = "Refreshed"
            } catch {
                if Task.isCancelled {
                    return
                }
                refreshStatus = "Failed"
            }
            finished = Date()
            countTask = nil
        }
    }
}
