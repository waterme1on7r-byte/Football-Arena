import SwiftUI
import WebKit
import Security

struct Languages: View {
    @AppStorage("language") var language = ""
    var body: some View {
        VStack(spacing:18) {
            Text("Football Arena").font(.custom(brand,size:36)).foregroundColor(gold)
            Text("Dil seçin / Choose language")
            ForEach(["tr","en"],id:\.self) { code in
                Button { language = code } label: {
                    Text(code == "tr" ? "Türkçe" : "English").frame(maxWidth:.infinity).padding().background(panel,in:RoundedRectangle(cornerRadius:12))
                }
            }
        }.padding(28).frame(maxWidth:400)
    }
}
struct SettingsView: View {
    @EnvironmentObject var m: ArenaModel
    @Environment(\.dismiss) var dismiss
    @AppStorage("language") var language = "tr"
    @AppStorage("noBlock") var noBlock = false
    @AppStorage("noSkip") var noSkip = false
    @AppStorage("desktop") var desktop = false
    @AppStorage("compactLinks") var compact = true
    @AppStorage("hideFooter") var hideFooter = false
    @AppStorage("zoomPercent") var zoom = 100
    @AppStorage("noPiP") var noPiP = false
    @AppStorage("noAutoPlay") var noAutoPlay = false
    @AppStorage("noSwipe") var noSwipe = false
    @AppStorage("columns") var columns = 0
    @State var mode: Lock?
    @State var enabled = Lock.exists
    @State private var tab = 0
    @Environment(\.horizontalSizeClass) private var width
    private var names: [String] {
        [tr("Uygulama","App"),tr("Ses ve Video","Audio & Video"),tr("Bağlantılar","Links"),tr("Ağ","Network")]
    }
    private var categories: some View {
        ForEach(names.indices,id:\.self) { i in
            Button { tab = i } label: {
                Text(names[i]).font(.subheadline.bold()).lineLimit(1)
                    .foregroundColor(tab == i ? gold : .secondary)
                    .padding(.horizontal,12).frame(minHeight:44)
                    .frame(maxWidth:width == .regular ? .infinity : nil,alignment:.leading)
                    .background(tab == i ? Color.white.opacity(0.09) : .clear,in:RoundedRectangle(cornerRadius:9))
            }
        }
    }
    var body: some View {
        VStack(spacing:0) {
            HStack {
                Text(tr("AYARLAR","SETTINGS")).font(.custom(brand,size:26)).foregroundColor(gold)
                Spacer()
                Button { dismiss() } label: { Image(systemName:"xmark").frame(width:44,height:44) }
                    .accessibilityLabel(tr("Kapat","Close"))
            }.padding(.horizontal,18).padding(.vertical,6).background(panel)
            Divider()
            if width != .regular {
                ScrollView(.horizontal,showsIndicators:false) { HStack { categories }.padding(8) }
            }
            HStack(spacing:0) {
                if width == .regular {
                    VStack { categories; Spacer() }.padding(10).frame(width:168)
                    Divider()
                }
            Form {
                if tab == 0 {
                Section(tr("Genel","General")) {
                    LabeledContent(tr("Sürüm","Version"),value:Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "–")
                    Picker(tr("Dil","Language"),selection:$language) {
                        Text("Türkçe").tag("tr")
                        Text("English").tag("en")
                    }
                    HStack {
                        Text(tr("Giriş kilidi kodu","Passcode"))
                        Spacer()
                        if enabled { Button(tr("Kaldır","Remove")) { mode = .remove }.tint(.red) }
                        Button(tr("Kod Girin","Enter code")) { mode = enabled ? .change : .create }
                    }.buttonStyle(.borderless)
                }.listRowBackground(panel)
                Section(tr("Görünüm","Appearance")) {
                    Toggle(tr("Küçük site düğmeleri","Compact site buttons"),isOn:$compact)
                    Toggle(tr("Alt çubuğu gizle","Hide footer"),isOn:$hideFooter)
                    Picker(tr("Sütun sayısı","Columns"),selection:$columns) {
                        Text(tr("Otomatik","Auto")).tag(0)
                        ForEach(1...4,id:\.self) { Text(String($0)).tag($0) }
                    }
                }.listRowBackground(panel)
                } else if tab == 1 {
                    Section(tr("Yeni sayfalar","New pages")) {
                        Toggle(tr("Resim içinde resim","Picture in Picture"),isOn:Binding(get:{ !noPiP },set:{ noPiP = !$0 }))
                        Toggle(tr("Otomatik oynatma","Autoplay"),isOn:Binding(get:{ !noAutoPlay },set:{ noAutoPlay = !$0 }))
                        Stepper(tr("Yakınlaştırma","Zoom") + "  \(zoom)%",value:$zoom,in:50...200,step:10)
                    }.listRowBackground(panel)
                    Section(tr("Görüntü","Display")) {
                        Toggle(tr("Yeni sayfalarda masaüstü görünümü","Desktop mode for new pages"),isOn:$desktop)
                    }.listRowBackground(panel)
                    Section(tr("Oynatma","Playback")) {
                        if m.pages.isEmpty { Text(tr("Açık sayfa yok","No open pages")).foregroundColor(.secondary) }
                        ForEach(m.pages) { page in PlaybackRow(page:page) }
                    }.listRowBackground(panel)
                } else if tab == 3 {
                Section(tr("Bağlantı","Connection")) { NetworkPanel() }.listRowBackground(panel)
                Section(tr("Gizlilik","Privacy")) {
                    Toggle(tr("Reklam engelleme","Block ads"),isOn:Binding(get:{ !noBlock },set:{ noBlock = !$0; m.applyFilters() }))
                    Toggle(tr("Otomatik atla","Auto-skip"),isOn:Binding(get:{ !noSkip },set:{ noSkip = !$0; m.applyFilters() }))
                    Button(tr("Önbelleği temizle","Clear cache")) {
                        WKWebsiteDataStore.default().removeData(ofTypes:[WKWebsiteDataTypeDiskCache,WKWebsiteDataTypeMemoryCache],modifiedSince:.distantPast) {}
                    }
                }.listRowBackground(panel)
                } else {
                Section(tr("Bağlantılar","Links")) {
                    Toggle(tr("Kaydırarak geri / ileri git","Swipe back and forward"),isOn:Binding(get:{ !noSwipe },set:{ enabled in
                        noSwipe = !enabled
                        m.pages.forEach { $0.web.allowsBackForwardNavigationGestures = enabled }
                    }))
                    Button(tr("Bağlantıları güncelle","Update links")) { Task { await m.refresh() } }
                    ForEach(m.sites) { s in
                        Button(s.name) { dismiss(); DispatchQueue.main.asyncAfter(deadline:.now()+0.4) { m.editor = s } }
                    }
                }.listRowBackground(panel)
                }
            }.id(tab).scrollContentBackground(.hidden).background(Color.white.opacity(0.035))
            }
        }.background(ink).tint(gold)
            .sheet(item:$mode) { action in Keypad(mode:action) { enabled = Lock.exists; mode = nil } }
    }
}
private struct PlaybackRow: View {
    @ObservedObject var page: Page
    var body: some View {
        Toggle(page.title,isOn:Binding(get:{ !page.muted },set:{ playing in
            page.muted = !playing
            page.web.setAllMediaPlaybackSuspended(!playing,completionHandler:nil)
        }))
    }
}
struct SiteEditor: View {
    @EnvironmentObject var m: ArenaModel
    @Environment(\.dismiss) var dismiss
    @State var site: ArenaSite
    var body: some View {
        NavigationStack {
            Form {
                Section(tr("Site adı","Name")) { TextField("Site",text:$site.name) }.listRowBackground(panel)
                Section("URL") { TextField("https://",text:$site.url).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled() }.listRowBackground(panel)
            }.scrollContentBackground(.hidden).background(ink)
            .navigationTitle(tr("Siteyi kaydet","Save site"))
            .toolbar {
                ToolbarItem(placement:.cancellationAction) { Button(tr("İptal","Cancel")) { dismiss() } }
                ToolbarItem(placement:.confirmationAction) {
                    Button(tr("Kaydet","Save")) {
                        guard let url = address(site.url) else { return }
                        site.url = url.absoluteString
                        site.custom = true
                        m.save(site)
                        dismiss()
                    }.disabled(address(site.url) == nil || site.name.trimmingCharacters(in:.whitespaces).isEmpty)
                }
            }
        }
    }
}
enum Lock: String, Identifiable {
    case unlock, create, change, remove
    var id: String { rawValue }
    static var query: [String:Any] {
        [kSecClass as String:kSecClassGenericPassword,kSecAttrService as String:"FootballArena",kSecAttrAccount as String:"pin"]
    }
    static var exists: Bool { SecItemCopyMatching(query as CFDictionary,nil) != errSecItemNotFound }
    static func verify(_ code: String) -> Bool {
        var q = query
        q[kSecReturnData as String] = true
        var result: CFTypeRef?
        return SecItemCopyMatching(q as CFDictionary,&result) == errSecSuccess && (result as? Data) == Data(code.utf8)
    }
    static func store(_ code: String) -> Bool {
        let attrs: [String:Any] = [kSecValueData as String:Data(code.utf8),kSecAttrAccessible as String:kSecAttrAccessibleWhenUnlockedThisDeviceOnly]
        if exists { return SecItemUpdate(query as CFDictionary,attrs as CFDictionary) == errSecSuccess }
        return SecItemAdd(query.merging(attrs) { _,new in new } as CFDictionary,nil) == errSecSuccess
    }
}
struct Keypad: View {
    let mode: Lock
    let done: () -> Void
    @State var digits = ""
    @State var first = ""
    @State var verified = false
    @State var message = ""
    @AppStorage("pinUntil") var until = 0.0
    @AppStorage("pinFails") var fails = 0
    var title: String {
        if mode == .unlock { return tr("Giriş kilidi kodu","Passcode") }
        if mode != .create && !verified { return tr("Geçerli kod","Current passcode") }
        return first.isEmpty ? tr("Yeni kod","New passcode") : tr("Yeni kodu tekrar girin","Re-enter new passcode")
    }
    var body: some View {
        ScrollView {
            VStack(spacing:16) {
                Image(systemName:"lock.fill").font(.title).foregroundColor(gold)
                Text(title).font(.title2.bold())
                HStack(spacing:14) { ForEach(0..<4,id:\.self) { i in Circle().fill(i < digits.count ? gold : Color.gray).frame(width:13,height:13) } }
                Text(message).foregroundColor(.red).font(.caption)
                LazyVGrid(columns:Array(repeating:GridItem(.flexible()),count:3)) {
                    ForEach(["1","2","3","4","5","6","7","8","9","C","0","⌫"],id:\.self) { key in
                        Button { enter(key) } label: { Text(key).font(.title2.bold()).frame(maxWidth:.infinity,minHeight:54).background(panel,in:RoundedRectangle(cornerRadius:12)) }
                    }
                }
            }.frame(maxWidth:310).padding(.top,42).frame(maxWidth:.infinity)
        }.background(ink)
    }
    func enter(_ key: String) {
        message = ""
        if key == "C" { digits = ""; return }
        if key == "⌫" { digits = String(digits.dropLast()); return }
        digits += key
        guard digits.count == 4 else { return }
        let code = digits
        digits = ""
        if mode != .create && !verified {
            let now = Date().timeIntervalSince1970
            guard now >= until else { message = tr("Lütfen bekleyin","Please wait"); return }
            guard Lock.verify(code) else {
                fails += 1
                if fails >= 5 { until = now + 30 }
                message = tr("Kod yanlış","Wrong code")
                return
            }
            fails = 0
            if mode == .unlock { done(); return }
            if mode == .remove {
                if SecItemDelete(Lock.query as CFDictionary) == errSecSuccess { done() }
                else { message = tr("Kaldırılamadı","Removal failed") }
                return
            }
            verified = true
        } else if first.isEmpty { first = code }
        else if first != code { first = ""; message = tr("Kodlar eşleşmiyor","Codes do not match") }
        else if Lock.store(code) { done() }
        else { message = tr("Kaydedilemedi","Save failed") }
    }
}
