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
    @AppStorage("hideFooter") var hideFooter = false
    @AppStorage("compactLinks") var compact = true
    @State var quick = false
    @State var settings = false
    @State var immersive = false
    @State var locked = Lock.exists
    var body: some View {
        Group {
            if language.isEmpty { Languages() }
            else if locked { Keypad(mode:.unlock) { locked = false } }
            else {
                GeometryReader { screen in
                VStack(spacing:0) {
                    if !immersive {
                        header.padding(.leading,screen.safeAreaInsets.leading).padding(.trailing,screen.safeAreaInsets.trailing)
                        tabs.padding(.trailing,screen.safeAreaInsets.trailing)
                    }
                    if m.pages.isEmpty {
                        VStack(spacing:12) {
                            Image(systemName:"play.tv").font(.largeTitle).foregroundColor(gold)
                            Text(tr("Bir site seçin","Pick a site")).font(.headline)
                            Text(tr("Yan yana izlemek için birden fazla site açın.","Open several sites to watch side by side.")).font(.footnote).foregroundColor(.secondary)
                        }.frame(maxWidth:.infinity,maxHeight:.infinity)
                    } else { grid }
                    if !immersive && !hideFooter {
                        Divider()
                        HStack {
                            Button { Task { await m.refresh() } } label: { Label(tr("Güncelle","Update"),systemImage:"arrow.clockwise") }
                            Spacer()
                            Text("howl.dev").tracking(3).foregroundColor(gold)
                            Spacer()
                            Text(m.status.isEmpty ? tr("Hazır","Ready") : m.status).lineLimit(1)
                        }.font(.system(size:10)).padding(.horizontal,10).frame(height:20)
                            .padding(.bottom,screen.safeAreaInsets.bottom > 0 ? 8 : 0)
                    }
                }.ignoresSafeArea(.container,edges:[.horizontal,.bottom])
                .statusBarHidden(true).persistentSystemOverlays(.hidden)
                .onChange(of:m.large) { _,id in if id == nil { immersive = false } }
                }
                .sheet(isPresented:$settings) { SettingsView() }
                .sheet(item:$m.editor) { SiteEditor(site:$0) }
            }
        }.frame(maxWidth:.infinity,maxHeight:.infinity).background(ink.ignoresSafeArea())
        .preferredColorScheme(.dark).tint(gold)
    }
    var header: some View {
        HStack(spacing:6) {
            HStack(spacing:5) {
                ArenaMark().frame(width:27,height:27)
                Text("Football Arena").font(.system(size:19,weight:.black,design:.default).width(.condensed))
                    .lineLimit(1).minimumScaleFactor(0.65)
                    .foregroundStyle(LinearGradient(colors:[Color(red:1,green:0.89,blue:0.6),gold,.white],startPoint:.leading,endPoint:.trailing))
            }
            Spacer(minLength:0)
            DPIButton()
            ViewThatFits(in:.horizontal) {
                controls(wide:true).fixedSize()
                controls(wide:false).fixedSize()
            }
        }.padding(.horizontal,10).frame(height:39).foregroundColor(gold)
        .background(LinearGradient(colors:[gold.opacity(0.11),ink],startPoint:.leading,endPoint:.trailing))
        .overlay(alignment:.bottom) { Rectangle().fill(gold.opacity(0.45)).frame(height:1) }
    }
    func controls(wide:Bool) -> some View {
        HStack(spacing:5) {
            if wide {
                HStack(spacing:0) {
                    ForEach(0...4,id:\.self) { i in
                        Button { columns = i } label: {
                            Text(i == 0 ? tr("Otomatik","Auto") : String(i))
                                .padding(.horizontal,8).frame(minWidth:28,minHeight:29)
                                .foregroundColor(columns == i ? ink : .white)
                                .background(columns == i ? gold : panel)
                        }
                    }
                }.clipShape(RoundedRectangle(cornerRadius:7))
                Button(tr("Tümünü kapat","Close all")) { closeAll() }
                    .padding(.horizontal,8).frame(height:29).background(panel,in:RoundedRectangle(cornerRadius:7))
            } else {
                Menu {
                    Picker(tr("Yerleşim","Layout"),selection:$columns) {
                        Text(tr("Otomatik","Auto")).tag(0)
                        ForEach(1...4,id:\.self) { Text("\($0)").tag($0) }
                    }
                    Button(tr("Tümünü kapat","Close all"),role:.destructive) { closeAll() }
                } label: { Image(systemName:"square.grid.2x2").font(.body).frame(width:28,height:32) }
            }
            Button { settings = true } label: {
                HStack(spacing:4) { Image(systemName:"gearshape"); if wide { Text(tr("Ayarlar","Settings")) } }
                    .padding(.horizontal,8).frame(height:29).background(panel,in:RoundedRectangle(cornerRadius:7))
            }.accessibilityLabel(tr("Ayarlar","Settings"))
            Button { m.editor = ArenaSite(name:"",url:"https://") } label: {
                Group { if wide { Text(tr("Site ekle","Add site")) } else { Image(systemName:"plus").bold() } }
                    .padding(.horizontal,9).frame(height:29).background(gold,in:RoundedRectangle(cornerRadius:7)).foregroundColor(ink)
            }.accessibilityLabel(tr("Site ekle","Add site"))
        }.font(.caption.bold()).foregroundColor(.white)
    }
    func closeAll() { m.pages.map(\.id).forEach(m.close) }
    var pinned: [ArenaSite] { m.sites.filter { $0.quick == true } }
    var tabs: some View {
        HStack {
            ScrollView(.horizontal,showsIndicators:false) {
                HStack {
                    ForEach(m.sites.filter { $0.quick != true }) { site in chip(site) }
                    ForEach(m.pages.filter { page in !m.sites.contains { $0.id == page.id } }) { page in
                        Button(page.title + "  ＋") { m.editor = ArenaSite(id:page.id,name:page.title,url:page.location) }
                            .padding(6).background(gold,in:Capsule()).foregroundColor(ink)
                    }
                }
            }
            Button { quick = true } label: {
                HStack(spacing:5) {
                    Image(systemName:"bolt.fill")
                    Text("\(pinned.count)").foregroundColor(ink).frame(width:18,height:18).background(gold,in:Circle())
                    Image(systemName:"chevron.down")
                }.padding(.horizontal,8).frame(height:29).background(Color(red:0.18,green:0.15,blue:0.1),in:Capsule())
                .overlay(Capsule().stroke(gold.opacity(0.55)))
            }.accessibilityLabel(tr("Hızlı erişim","Quick access"))
            .popover(isPresented:$quick) {
                VStack(spacing:0) {
                    Text(tr("Hızlı erişim","Quick access")).font(.headline).foregroundColor(gold).padding(10)
                    Divider()
                    ScrollView {
                        if pinned.isEmpty { Text(tr("Henüz site eklenmedi","No pinned sites")).padding() }
                        ForEach(pinned) { s in
                            HStack {
                                Button { quick = false; m.open(s) } label: {
                                    HStack {
                                        Text(s.name).lineLimit(1)
                                        Spacer()
                                        if m.pages.contains(where:{ $0.id == s.id }) { Image(systemName:"checkmark").foregroundColor(gold) }
                                    }.frame(height:44).contentShape(Rectangle())
                                }.foregroundColor(.white)
                                Menu { actions(s) } label: { Image(systemName:"ellipsis").frame(width:42,height:44) }
                            }.padding(.leading,14)
                            Divider()
                        }
                    }
                }.font(.subheadline.bold()).frame(width:250,height:min(275,CGFloat(max(1,pinned.count))*46+48))
                .background(panel).presentationBackground(panel).presentationCompactAdaptation(.popover)
            }
        }.font(.system(size:compact ? 11 : 12,weight:.semibold)).padding(.horizontal,8).padding(.vertical,4)
    }
    func chip(_ s: ArenaSite) -> some View {
        let active = m.pages.contains { $0.id == s.id }
        let hue = Double(s.name.utf8.reduce(0) { ($0 * 31 + Int($1)) % 360 }) / 360
        return HStack(spacing:0) {
            Button { m.open(s) } label: {
                HStack {
                    Text(String(s.name.prefix(1))).foregroundColor(ink).frame(width:compact ? 18 : 21,height:compact ? 18 : 21).background(Color(hue:hue,saturation:0.64,brightness:1).gradient,in:Circle())
                    Text(s.name)
                }.padding(.leading,7).frame(height:compact ? 29 : 35)
            }
            Menu { actions(s) } label: { Image(systemName:"ellipsis").rotationEffect(.degrees(90)).frame(width:compact ? 24 : 28,height:compact ? 29 : 35) }
        }.foregroundColor(active ? gold : .white).background(active ? gold.opacity(0.12) : panel,in:Capsule())
        .overlay(Capsule().stroke(active ? gold : .white.opacity(0.12)).allowsHitTesting(false))
    }
    @ViewBuilder func actions(_ site: ArenaSite) -> some View {
        Button(tr("Aç / Kapat","Open / Close")) { m.open(site) }
        Button(tr("Düzenle","Edit")) { quick = false; m.editor = site }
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
                }.font(.subheadline).padding(.horizontal,11).frame(height:32)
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
