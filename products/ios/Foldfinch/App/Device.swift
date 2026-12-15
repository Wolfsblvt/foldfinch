import Foundation

/// What the device says about itself: its system version and its model code. A person's own report
/// carries both, and so does the diagnostics a tester copies. Neither names a device or a person.
enum Device {
    /// The system, as in "iOS 27.1".
    static var system: String {
        let version = ProcessInfo.processInfo.operatingSystemVersion
        return "iOS \(version.majorVersion).\(version.minorVersion)" + (version.patchVersion > 0 ? ".\(version.patchVersion)" : "")
    }

    /// The model code, as in "iPhone18,4". It names a model, not a device.
    static var model: String? {
        if let simulated = ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"] { return simulated }
        var info = utsname()
        uname(&info)
        let code = withUnsafeBytes(of: info.machine) { bytes in
            String(decoding: bytes.prefix(while: { $0 != 0 }), as: UTF8.self)
        }
        return code.isEmpty ? nil : code
    }
}
