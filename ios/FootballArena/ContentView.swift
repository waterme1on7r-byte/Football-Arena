import SwiftUI
import WebKit
import CoreText

let gold = Color(red:0.96,green:0.77,blue:0.32)
let ink = Color(red:0.043,green:0.059,blue:0.078)
let panel = Color(red:0.08,green:0.11,blue:0.15)
let brand: String = {
    guard let url = Bundle.main.url(forResource:"big_shoulders_display",withExtension:"ttf"),
          let provider = CGDataProvider(url:url as CFURL), let font = CGFont(provider),
          let name = font.postScriptName else { return "HelveticaNeue-Bold" }
    CTFontManagerRegisterGraphicsFont(font,nil)
    return name as String
}()
struct ContentView: View {
    @EnvironmentObject var m: ArenaModel
    @AppStorage("columns") var columns = 0
    @AppStorage("language") var language = ""
    @State var settings = false
    @State var immersive = false
    @State var locked = Lock.exists
    var body: some View {
        Group {
            if language.isEmpty { Languages() }
            else if locked { Keypad(mode:.unlock) { locked = false } }
            else {
                VStack(spacing:0) {
                    if !immersive {
                        header
                        tabs
                    }
                    if m.pages.isEmpty {
                        VStack(spacing:12) {
                            Image(systemName:"play.tv").font(.largeTitle).foregroundColor(gold)
                            Text(tr("Bir site seçin","Pick a site")).font(.headline)
                            Text(tr("Yan yana izlemek için birden fazla site açın.","Open several sites to watch side by side.")).font(.footnote).foregroundColor(.secondary)
                        }.frame(maxWidth:.infinity,maxHeight:.infinity)
                    } else { grid }
                    if !immersive {
                        Divider()
                        HStack {
                            Button { Task { await m.refresh() } } label: { Label(tr("Güncelle","Update"),systemImage:"arrow.clockwise") }
                            Spacer()
                            Text("howl.dev").tracking(3).foregroundColor(gold)
                            Spacer()
                            Text(m.status.isEmpty ? tr("Hazır","Ready") : m.status).lineLimit(1)
                        }.font(.caption).padding(9)
                    }
                }.sheet(isPresented:$settings) { SettingsView() }
                .sheet(item:$m.editor) { SiteEditor(site:$0) }
            }
        }.frame(maxWidth:.infinity,maxHeight:.infinity).background(ink.ignoresSafeArea())
        .preferredColorScheme(.dark).tint(gold)
    }
    var header: some View {
        HStack(spacing:12) {
            DPIButton()
            Menu {
                Picker(tr("Yerleşim","Layout"),selection:$columns) {
                    Text(tr("Otomatik","Auto")).tag(0)
                    ForEach(1...4,id:\.self) { Text("\($0)").tag($0) }
                }
                Button(tr("Tümünü kapat","Close all"),role:.destructive) { m.pages.map(\.id).forEach(m.close) }
            } label: { Image(systemName:"square.grid.2x2") }
            Button { settings = true } label: { Image(systemName:"gearshape") }
            Button { m.editor = ArenaSite(name:"",url:"https://") } label: { Image(systemName:"plus").bold().padding(8).background(gold,in:RoundedRectangle(cornerRadius:8)).foregroundColor(ink) }
            Spacer(minLength:0)
            HStack(spacing:6) {
                ArenaMark().frame(width:30,height:30)
                Text("Football Arena").font(.custom(brand,size:27).weight(.heavy)).lineLimit(1).minimumScaleFactor(0.55)
                    .foregroundStyle(LinearGradient(colors:[Color(red:1,green:0.89,blue:0.6),gold,.white],startPoint:.leading,endPoint:.trailing))
            }
        }.padding(.horizontal,12).frame(height:50).foregroundColor(gold)
        .background(LinearGradient(colors:[gold.opacity(0.11),ink],startPoint:.trailing,endPoint:.leading))
        .overlay(alignment:.bottom) { Rectangle().fill(gold.opacity(0.45)).frame(height:1) }
    }
    var tabs: some View {
        HStack {
            ScrollView(.horizontal,showsIndicators:false) {
                HStack {
                    ForEach(m.sites.filter { $0.quick != true }) { site in chip(site) }
                    ForEach(m.pages.filter { page in !m.sites.contains { $0.id == page.id } }) { page in
                        Button(page.title + "  ＋") { m.editor = ArenaSite(id:page.id,name:page.title,url:page.location) }
                            .padding(9).background(gold,in:Capsule()).foregroundColor(ink)
                    }
                }
            }
            Menu {
                ForEach(m.sites.filter { $0.quick == true }) { s in
                    Menu(s.name) { actions(s) }
                }
            } label: { Label("\(m.sites.filter { $0.quick == true }.count)",systemImage:"bolt.fill").padding(8).background(gold.opacity(0.12),in:Capsule()) }
        }.font(.caption.bold()).padding(8)
    }
    func chip(_ s: ArenaSite) -> some View {
        let active = m.pages.contains { $0.id == s.id }
        let hue = Double(s.name.utf8.reduce(0) { ($0 * 31 + Int($1)) % 360 }) / 360
        return HStack(spacing:0) {
            Button { m.open(s) } label: {
                HStack {
                    Text(String(s.name.prefix(1))).foregroundColor(ink).frame(width:21,height:21).background(Color(hue:hue,saturation:0.64,brightness:1).gradient,in:Circle())
                    Text(s.name)
                }.padding(.leading,7).frame(height:35)
            }
            Menu { actions(s) } label: { Image(systemName:"ellipsis").rotationEffect(.degrees(90)).frame(width:28,height:35) }
        }.foregroundColor(active ? gold : .white).background(active ? gold.opacity(0.12) : panel,in:Capsule())
        .overlay(Capsule().stroke(active ? gold : .white.opacity(0.12)).allowsHitTesting(false))
    }
    @ViewBuilder func actions(_ site: ArenaSite) -> some View {
        Button(tr("Aç / Kapat","Open / Close")) { m.open(site) }
        Button(tr("Düzenle","Edit")) { m.editor = site }
        Button(tr("Sola taşı","Move left")) { m.move(site,-1) }
        Button(tr("Sağa taşı","Move right")) { m.move(site,1) }
        Button(site.quick == true ? tr("Hızlı erişimden çıkar","Unpin") : tr("Hızlı erişime ekle","Pin")) {
            var copy = site
            copy.quick = site.quick != true
            m.save(copy)
        }
        Button(tr("Sil","Delete"),role:.destructive) { m.remove(site) }
    }
    var grid: some View {
        GeometryReader { geo in
            let count = m.large == nil ? m.pages.count : 1
            let cols = min(count,columns == 0 ? (geo.size.width < 550 ? 1 : Int(ceil(sqrt(Double(count))))) : columns)
            let rows = (count + max(1,cols) - 1) / max(1,cols)
            let w = geo.size.width / CGFloat(max(1,cols))
            let h = max(155,geo.size.height / CGFloat(max(1,rows)))
            ScrollView {
                ZStack(alignment:.topLeading) {
                    ForEach(m.pages) { page in
                        let i = m.large == nil ? (m.pages.firstIndex { $0.id == page.id } ?? 0) : 0
                        let visible = m.large == nil || m.large == page.id
                        Pane(page:page,immersive:$immersive)
                            .frame(width:w,height:h).clipped().opacity(visible ? 1 : 0).allowsHitTesting(visible)
                            .offset(x:CGFloat(i % max(1,cols))*w,y:CGFloat(i / max(1,cols))*h)
                    }
                }.frame(width:geo.size.width,height:h * CGFloat(rows),alignment:.topLeading)
            }.scrollDisabled(false)
        }
    }
}

struct Pane: View {
    @EnvironmentObject var m: ArenaModel
    @ObservedObject var page: Page
    @Binding var immersive: Bool
    @State var draft = ""
    @State var editing = false
    var body: some View {
        VStack(spacing:0) {
            ScrollView(.horizontal,showsIndicators:false) {
                HStack(spacing:15) {
                    Button { draft = page.location; editing = true } label: { Text(page.title).bold().lineLimit(1) }
                    Button { page.web.goBack() } label: { Image(systemName:"chevron.left") }
                    Button { page.web.goForward() } label: { Image(systemName:"chevron.right") }
                    Button {
                        page.muted.toggle()
                        page.web.setAllMediaPlaybackSuspended(page.muted,completionHandler:nil)
                    } label: { Image(systemName:page.muted ? "play.fill" : "pause.fill") }
                    Button { retry() } label: { Image(systemName:"arrow.clockwise") }
                    Button {
                        immersive.toggle()
                        m.large = immersive ? page.id : nil
                    } label: { Image(systemName:immersive ? "arrow.down.right.and.arrow.up.left" : "arrow.up.left.and.arrow.down.right") }
                    Button { immersive = false; m.close(page.id) } label: { Image(systemName:"xmark") }
                    Button("−") { page.web.pageZoom = max(0.5,page.web.pageZoom - 0.1) }
                    Button("100%") { page.web.pageZoom = 1 }
                    Button("+") { page.web.pageZoom = min(3,page.web.pageZoom + 0.1) }
                }.font(.subheadline).padding(.horizontal,11).frame(height:38)
            }
            if page.loading { ProgressView().progressViewStyle(.linear) }
            WebView(page:page).overlay {
                if let error = page.error {
                    VStack { Text(error); Button(tr("Tekrar dene","Retry")) { retry() } }
                        .padding().frame(maxWidth:.infinity,maxHeight:.infinity).background(ink)
                }
            }
        }.background(panel).clipShape(RoundedRectangle(cornerRadius:9)).padding(3)
        .alert(tr("Adres","Address"),isPresented:$editing) {
            TextField("URL",text:$draft).keyboardType(.URL).textInputAutocapitalization(.never)
            Button(tr("Git","Go")) { if let u = address(draft) { page.load(u) } }
            Button(tr("İptal","Cancel"),role:.cancel) {}
        }
    }
    func retry() {
        if page.error != nil, let u = address(page.location) { page.load(u) }
        else { page.web.reload() }
    }
}
