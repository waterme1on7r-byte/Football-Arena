import SwiftUI
import WebKit

struct ArenaSite: Identifiable, Codable {
    var id = UUID().uuidString
    var name: String
    var url: String
    var quick: Bool?
    var custom: Bool?
}
struct Catalog: Codable { let sites: [ArenaSite] }
func address(_ text: String) -> URL? {
    let s = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard let url = URL(string: s.contains("://") ? s : "https://" + s),
          ["https","http"].contains(url.scheme?.lowercased() ?? ""), let host = url.host, !host.isEmpty, url.user == nil else { return nil }
    return url
}
let prefs = UserDefaults.standard
func tr(_ turkish: String, _ english: String) -> String {
    prefs.string(forKey:"language") == "en" ? english : turkish
}
final class ArenaModel: ObservableObject {
    @Published var sites: [ArenaSite] = [] {
        didSet { prefs.set(try? JSONEncoder().encode(sites), forKey:"sites") }
    }
    @Published var pages: [Page] = []
    @Published var large: String?
    @Published var editor: ArenaSite?
    @Published var status = ""
    @Published var rules: WKContentRuleList?
    var deleted = Set(prefs.stringArray(forKey:"removed") ?? [])
    init() {
        _ = Routing.shared
        let data = Bundle.main.url(forResource:"sites",withExtension:"json").flatMap { try? Data(contentsOf:$0) }
        let saved = prefs.data(forKey:"sites").flatMap { try? JSONDecoder().decode([ArenaSite].self,from:$0) }
        sites = saved ?? data.flatMap { try? JSONDecoder().decode(Catalog.self,from:$0).sites } ?? []
        if sites.isEmpty { status = tr("Site listesi boş","No sites") }
        prepareRules { [weak self] list in
            self?.rules = list
            self?.applyFilters()
        }
    }
    func applyFilters() { pages.forEach { $0.configure(rules) } }
    func open(_ site: ArenaSite) {
        large = nil
        if pages.contains(where: {$0.id == site.id}) { close(site.id); return }
        guard let url = address(site.url) else { return }
        let page = Page(site)
        page.popup = { [weak self] url in
            self?.open(ArenaSite(name:url.host ?? "Site",url:url.absoluteString))
        }
        pages.append(page)
        page.configure(rules)
        Task { @MainActor [weak page] in
            let r = Routing.shared
            for _ in 0..<40 where r.mode != "off" && !r.ready && r.failure.isEmpty {
                try? await Task.sleep(for:.milliseconds(50))
            }
            page?.load(url)
        }
    }
    func close(_ id: String) {
        pages.first(where: {$0.id == id})?.stop()
        pages.removeAll { $0.id == id }
        if large == id { large = nil }
    }
    func save(_ site: ArenaSite) {
        if let i = sites.firstIndex(where: {$0.id == site.id}) { sites[i] = site }
        else { sites.append(site) }
        if let page = pages.first(where: {$0.id == site.id}) {
            page.title = site.name
        }
    }
    func remove(_ site: ArenaSite) {
        deleted.insert(site.id)
        prefs.set(Array(deleted),forKey:"removed")
        sites.removeAll { $0.id == site.id }
        close(site.id)
    }
    func move(_ site: ArenaSite, _ delta: Int) {
        let peers = sites.indices.filter { (sites[$0].quick == true) == (site.quick == true) }
        guard let i = peers.firstIndex(where: {sites[$0].id == site.id}), peers.indices.contains(i+delta) else { return }
        sites.swapAt(peers[i],peers[i+delta])
    }
    @MainActor func refresh() async {
        status = tr("Güncelleniyor…","Updating…")
        do {
            let (data,response) = try await URLSession.shared.data(from:URL(string:"https://raw.githubusercontent.com/waterme1on7r-byte/Football-Arena/main/sites.json")!)
            guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
            let remote = try JSONDecoder().decode(Catalog.self,from:data).sites
            var merged = sites
            for s in remote where !deleted.contains(s.id) && address(s.url) != nil {
                if let i = merged.firstIndex(where: {$0.id == s.id}) {
                    if merged[i].custom != true { merged[i].url = s.url }
                } else { merged.append(s) }
            }
            sites = merged
            status = tr("Güncellendi","Updated")
        } catch { status = error.localizedDescription }
    }
}
