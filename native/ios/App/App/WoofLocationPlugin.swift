import Foundation
import UIKit
import CoreLocation
import Capacitor

private struct WoofFix: Codable {
    let t: Double
    let lat: Double
    let lng: Double
    let accuracy: Double

    var js: [String: Double] { ["t": t, "lat": lat, "lng": lng, "accuracy": accuracy] }
}

final class WoofBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(WoofLocationPlugin())
    }
}

@objc(WoofLocationPlugin)
final class WoofLocationPlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    let identifier = "WoofLocationPlugin"
    let jsName = "WoofLocation"
    let pluginMethods: [CAPPluginMethod] = ["start", "read", "stop", "clear"].map {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }

    private let manager = CLLocationManager()
    private let prefs = UserDefaults.standard
    private let idKey = "woof-location-id"
    private var activeID: String?
    private var startTime: Double = 0
    private var phase = "interrupted"
    private var fixes: [WoofFix] = []
    private var locationFile: URL?
    private var pending: (String, CAPPluginCall)?
    private let maxFixes = 20_000

    override func load() {
        manager.delegate = self
        manager.activityType = .fitness
        manager.desiredAccuracy = kCLLocationAccuracyBest
        manager.distanceFilter = 3
        manager.pausesLocationUpdatesAutomatically = false
        manager.showsBackgroundLocationIndicator = true
        do {
            let folder = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                                     appropriateFor: nil, create: true)
            locationFile = folder.appendingPathComponent("woof-location.jsonl")
            if let file = locationFile, FileManager.default.fileExists(atPath: file.path) {
                try excludeBackup(file)
                if prefs.string(forKey: idKey) != nil {
                    let bytes = try Data(contentsOf: file)
                    fixes = bytes.split(separator: 10).compactMap { try? JSONDecoder().decode(WoofFix.self, from: Data($0)) }
                }
            }
        } catch {
            locationFile = nil
        }
    }

    private func excludeBackup(_ file: URL) throws {
        var address = file
        var attributes = URLResourceValues()
        attributes.isExcludedFromBackup = true
        try address.setResourceValues(attributes)
    }

    private func id(from call: CAPPluginCall) -> String? {
        guard let id = call.getString("id"), id.range(of: "^[A-Za-z0-9_-]{1,120}$", options: .regularExpression) != nil else {
            call.reject("Identifiant de balade invalide.")
            return nil
        }
        return id
    }

    @objc func start(_ call: CAPPluginCall) {
        guard let id = id(from: call) else { return }
        DispatchQueue.main.async {
            switch self.manager.authorizationStatus {
            case .notDetermined:
                guard self.pending == nil else { call.reject("Autorisation GPS déjà demandée."); return }
                self.pending = (id, call)
                self.manager.requestWhenInUseAuthorization()
            case .authorizedWhenInUse, .authorizedAlways:
                self.begin(id, call)
            default:
                call.reject("Autorise la localisation pendant l’utilisation de WOOF dans les réglages.")
            }
        }
    }

    private func begin(_ id: String, _ call: CAPPluginCall) {
        guard UIApplication.shared.applicationState != .background else {
            call.reject("Ouvre WOOF pour démarrer ou reprendre la balade.")
            return
        }
        guard manager.accuracyAuthorization == .fullAccuracy else {
            call.reject("Active la position exacte pour WOOF dans les réglages du téléphone.")
            return
        }
        guard let file = locationFile else { call.reject("Le journal GPS local est indisponible."); return }
        guard activeID == nil || activeID == id else { call.reject("Une autre balade tourne déjà."); return }
        do {
            if prefs.string(forKey: idKey) != id || !FileManager.default.fileExists(atPath: file.path) {
                try Data().write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
                try excludeBackup(file)
                fixes.removeAll()
            }
            prefs.set(id, forKey: idKey)
            phase = "running"
            activeID = id
            startTime = Date().timeIntervalSince1970 * 1000
            manager.allowsBackgroundLocationUpdates = true
            manager.startUpdatingLocation()
            call.resolve()
        } catch {
            call.reject("Le journal GPS local est indisponible.")
        }
    }

    private func snapshot(_ id: String, after: Double) -> [String: Any] {
        let matches = prefs.string(forKey: idKey) == id
        return ["phase": matches ? phase : "missing", "points": matches ? fixes.filter { $0.t > after }.map(\.js) : []]
    }

    @objc func read(_ call: CAPPluginCall) {
        guard let id = id(from: call) else { return }
        DispatchQueue.main.async { call.resolve(self.snapshot(id, after: call.getDouble("after") ?? 0)) }
    }

    @objc func stop(_ call: CAPPluginCall) {
        guard let id = id(from: call) else { return }
        DispatchQueue.main.async {
            if self.prefs.string(forKey: self.idKey) == id { self.end("stopped") }
            call.resolve(self.snapshot(id, after: call.getDouble("after") ?? 0))
        }
    }

    @objc func clear(_ call: CAPPluginCall) {
        guard let id = id(from: call) else { return }
        DispatchQueue.main.async {
            if self.prefs.string(forKey: self.idKey) == id {
                self.end("stopped")
                do {
                    if let file = self.locationFile, FileManager.default.fileExists(atPath: file.path) {
                        try FileManager.default.removeItem(at: file)
                    }
                    self.prefs.removeObject(forKey: self.idKey)
                    self.fixes.removeAll()
                } catch {
                    call.reject("Impossible d’effacer le journal GPS local.")
                    return
                }
            }
            call.resolve()
        }
    }

    private func end(_ next: String) {
        activeID = nil
        phase = next
        manager.stopUpdatingLocation()
        manager.allowsBackgroundLocationUpdates = false
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        switch manager.authorizationStatus {
        case .authorizedWhenInUse, .authorizedAlways:
            if let (id, call) = pending {
                pending = nil
                begin(id, call)
            }
        case .denied, .restricted:
            pending?.1.reject("Autorise la localisation de WOOF dans les réglages.")
            pending = nil
            if activeID != nil { end("interrupted") }
        default: break
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard activeID != nil, let file = locationFile else { return }
        do {
            let handle = try FileHandle(forWritingTo: file)
            defer { try? handle.close() }
            try handle.seekToEnd()
            for item in locations.sorted(by: { $0.timestamp < $1.timestamp }) {
                let t = (item.timestamp.timeIntervalSince1970 * 1000).rounded()
                guard t >= startTime, t > (fixes.last?.t ?? 0),
                      item.horizontalAccuracy >= 0, item.horizontalAccuracy <= 100,
                      CLLocationCoordinate2DIsValid(item.coordinate) else { continue }
                if fixes.count >= maxFixes { end("interrupted"); break }
                let fix = WoofFix(t: t, lat: item.coordinate.latitude, lng: item.coordinate.longitude,
                                  accuracy: item.horizontalAccuracy)
                var bytes = try JSONEncoder().encode(fix)
                bytes.append(10)
                try handle.write(contentsOf: bytes)
                fixes.append(fix)
            }
        } catch {
            end("interrupted")
        }
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        if let locationError = error as? CLError, locationError.code == .locationUnknown { return }
        if activeID != nil { end("interrupted") }
    }
}
