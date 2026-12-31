import MapKit
import SwiftUI

enum Provider: String, CaseIterable {
    case osm = "OpenStreetMap", google = "Google Maps", azure = "Azure Maps"

    var endpoint: URL? {
        let key = self == .google ? "googleMapsUrl" : "azureMapsUrl"
        guard self != .osm, let url = URL(string: Services.config("map-providers").string(key)),
              url.scheme == "https", url.host != nil else {
            return nil
        }
        return url
    }

    func image(_ coordinate: CLLocationCoordinate2D, _ zoom: Int, _ width: Int, _ height: Int) -> URL? {
        guard let endpoint else {
            return nil
        }
        let lat = coordinate.latitude
        let lon = coordinate.longitude
        let values = self == .google ?
            ["center": "\(lat),\(lon)", "size": "\(width)x\(height)", "scale": "2"] :
            ["center": "\(lon),\(lat)", "width": "\(width)", "height": "\(height)",
             "tilesetId": "microsoft.base.road", "api-version": "2024-04-01"]
        return endpoint.appending(queryItems: values.map { URLQueryItem(name: $0.key, value: $0.value) } +
                                  [URLQueryItem(name: "zoom", value: String(zoom))])
    }
}

struct LocationView: View {
    @StateObject private var location = Position()
    @State private var zoom = 15
    @State private var center = MKMapPoint(x: 0, y: 0)
    @State private var provider = Provider.osm
    @State private var expanded = false
    @GestureState private var offset = CGSize.zero
    private var scale: Double { 256 * pow(2, Double(zoom)) / MKMapRect.world.size.width }

    var body: some View {
        Button("Find my location", systemImage: "location", action: location.find)
            .buttonStyle(WorkspaceButtonStyle(prominent: true))
            .onReceive(location.$point) { point in
                if let point {
                    center = MKMapPoint(point)
                    zoom = 15
                }
            }
        if !location.issue.isEmpty {
            Text(location.issue)
        }
        if let point = location.point {
            Picker("Map provider", selection: $provider) {
                ForEach(Provider.allCases.filter { $0 == .osm || $0.endpoint != nil }, id: \.self) { item in
                    Text(item.rawValue).tag(item)
                }
            }
            map(point).frame(height: 370).fullScreenCover(isPresented: $expanded) { map(point) }
            Text("Accuracy ±\(Int(location.accuracy)) m · \(point.latitude), \(point.longitude)").font(.caption)
            Button("Open in Maps", systemImage: "map") {
                MKMapItem(placemark: MKPlacemark(coordinate: point)).openInMaps()
            }.buttonStyle(WorkspaceButtonStyle())
        }
    }

    func change(_ step: Int) {
        zoom = min(19, max(2, zoom + step))
    }

    func map(_ point: CLLocationCoordinate2D) -> some View {
        GeometryReader { proxy in
            let w = min(proxy.size.width, provider == .osm ? proxy.size.width : 640)
            let h = min(proxy.size.height, provider == .osm ? proxy.size.height : 640)
            let pin = MKMapPoint(point)
            ZStack {
                if provider == .osm {
                    tiles(w, h)
                } else if let url = provider.image(center.coordinate, zoom, Int(w), Int(h)) {
                    AsyncImage(url: url) { phase in
                        if let image = phase.image {
                            image.resizable()
                        } else if phase.error != nil {
                            Text("Map unavailable")
                        } else {
                            ProgressView()
                        }
                    }.frame(width: w, height: h)
                }
                Circle().fill(.blue).frame(width: 16, height: 16).overlay(Circle().stroke(.white, lineWidth: 3))
                    .position(x: w / 2 + (pin.x - center.x) * scale, y: h / 2 + (pin.y - center.y) * scale)
            }.frame(width: w, height: h).offset(offset).frame(width: w, height: h).clipped()
                .contentShape(Rectangle())
                .highPriorityGesture(DragGesture().updating($offset) { value, state, _ in
                    state = value.translation
                }.onEnded { value in
                    let world = MKMapRect.world.size.width
                    center.x = (center.x - value.translation.width / scale + world).truncatingRemainder(dividingBy: world)
                    center.y = min(world, max(0, center.y - value.translation.height / scale))
                })
                .simultaneousGesture(MagnifyGesture().onEnded { change(Int(log2($0.magnification).rounded())) })
                .overlay(alignment: .topTrailing) {
                    VStack {
                        Button(expanded ? "Restore map" : "Maximize map", systemImage: "arrow.up.left.and.arrow.down.right") { expanded.toggle() }
                        Button("Recenter", systemImage: "location") {
                            center = pin
                            zoom = 15
                        }
                        Button("Zoom in", systemImage: "plus") { change(1) }
                        Text("\(zoom)").bold()
                        Button("Zoom out", systemImage: "minus") { change(-1) }
                    }.labelStyle(.iconOnly)
                        .buttonStyle(WorkspaceButtonStyle(iconOnly: true))
                        .padding(8).background(.regularMaterial, in: RoundedRectangle(cornerRadius: 14)).padding(8)
                }
                .overlay(alignment: .bottomLeading) {
                    if provider == .osm {
                        Link("© OpenStreetMap contributors", destination: URL(string: "https://www.openstreetmap.org/copyright")!)
                            .font(.caption2).padding(4).background(.regularMaterial)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    func tiles(_ width: CGFloat, _ height: CGFloat) -> some View {
        let left = center.x * scale - width / 2
        let top = center.y * scale - height / 2
        let count = 1 << zoom
        let columns = Int(floor(left / 256))...Int(floor((left + width) / 256))
        let rows = max(0, Int(floor(top / 256)))...min(count - 1, Int(floor((top + height) / 256)))
        return ForEach(Array(columns), id: \.self) { x in
            ForEach(Array(rows), id: \.self) { y in
                let column = ((x % count) + count) % count
                MapTile(path: "\(zoom)/\(column)/\(y)").frame(width: 256, height: 256)
                    .position(x: CGFloat(x * 256 + 128) - left, y: CGFloat(y * 256 + 128) - top)
            }
        }
    }
}

struct MapTile: View {
    let path: String
    @State private var image: UIImage?
    @State private var failed = false

    var body: some View {
        ZStack {
            if let image {
                Image(uiImage: image).resizable()
            } else if failed {
                Text("Map unavailable")
            } else {
                ProgressView()
            }
        }.task(id: path) {
            failed = false
            image = nil
            var request = URLRequest(url: URL(string: "https://tile.openstreetmap.org/\(path).png")!)
            request.setValue("ClassifiedAdsSwift/1.0 (github.com/phongnguyend/Practical.CleanArchitecture)", forHTTPHeaderField: "User-Agent")
            if let result = try? await URLSession.shared.data(for: request), !Task.isCancelled {
                image = UIImage(data: result.0)
            }
            failed = image == nil
        }
    }
}
