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
    @State var mode: Lock?
    @State var enabled = Lock.exists
    var body: some View {
        NavigationStack {
            Form {
                Section(tr("Uygulama","App")) {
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
                Section(tr("Ağ","Network")) {
                    Toggle(tr("Reklam engelleme","Block ads"),isOn:Binding(get:{ !noBlock },set:{ noBlock = !$0; m.applyFilters() }))
                    Toggle(tr("Otomatik atla","Auto-skip"),isOn:Binding(get:{ !noSkip },set:{ noSkip = !$0; m.applyFilters() }))
                    Toggle(tr("Yeni sayfalarda masaüstü görünümü","Desktop mode for new pages"),isOn:$desktop)
                    Button(tr("Önbelleği temizle","Clear cache")) {
                        WKWebsiteDataStore.default().removeData(ofTypes:[WKWebsiteDataTypeDiskCache,WKWebsiteDataTypeMemoryCache],modifiedSince:.distantPast) {}
                    }
                }.listRowBackground(panel)
                Section(tr("Bağlantılar","Links")) {
                    Button(tr("Bağlantıları güncelle","Update links")) { Task { await m.refresh() } }
                    ForEach(m.sites) { s in
                        Button(s.name) { dismiss(); DispatchQueue.main.asyncAfter(deadline:.now()+0.4) { m.editor = s } }
                    }
                }.listRowBackground(panel)
            }.scrollContentBackground(.hidden).background(ink)
            .navigationTitle(tr("Ayarlar","Settings")).toolbar { Button(tr("Kapat","Close")) { dismiss() } }
            .sheet(item:$mode) { action in Keypad(mode:action) { enabled = Lock.exists; mode = nil } }
        }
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
