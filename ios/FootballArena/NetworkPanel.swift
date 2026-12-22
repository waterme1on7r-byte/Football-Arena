import SwiftUI

struct ArenaMark: View {
    var body: some View {
        Canvas { c,s in
            c.scaleBy(x:s.width/48,y:s.height/48)
            c.stroke(Path(ellipseIn:CGRect(x:2,y:7,width:44,height:34)),with:.color(gold),lineWidth:2.4)
            var field = Path(CGRect(x:11,y:15,width:26,height:18))
            field.move(to:CGPoint(x:24,y:15))
            field.addLine(to:CGPoint(x:24,y:33))
            field.addEllipse(in:CGRect(x:20,y:20,width:8,height:8))
            c.stroke(field,with:.color(.white),lineWidth:1.5)
        }
    }
}

struct DPIButton: View {
    @ObservedObject var r = Routing.shared
    var body: some View {
        Menu {
            RoutePicker()
            Button(tr("Yeniden başlat","Restart")) { r.start() }.disabled(r.mode == "off")
        } label: {
            HStack(spacing:4) {
                Circle().fill(r.mode == "off" ? Color.gray : r.ready ? Color.green : r.failure.isEmpty ? gold : Color.red).frame(width:7,height:7)
                Text("DPI").font(.caption.bold())
            }.padding(7).background(panel,in:RoundedRectangle(cornerRadius:8))
        }
    }
}
struct RoutePicker: View {
    @ObservedObject var r = Routing.shared
    var body: some View {
        Picker(tr("Bağlantı yönlendirmesi","Connection routing"),selection:Binding(get:{ r.mode },set:{ r.select($0) })) {
            Text(tr("Otomatik","Automatic")).tag("auto")
            Text(tr("Doğrudan","Direct")).tag("off")
            Text(tr("Her zaman","Always")).tag("always")
        }
    }
}
struct NetworkPanel: View {
    @ObservedObject var r = Routing.shared
    var body: some View {
        Toggle("DPI",isOn:Binding(get:{ r.mode != "off" },set:{ r.select($0 ? "auto" : "off") }))
        RoutePicker()
        DisclosureGroup(tr("DPI seçenekleri ve tanılama","DPI options & diagnostics")) {
            Picker(tr("Parça boyutu","Fragment size"),selection:$r.size) {
                ForEach([8,16,32,64],id:\.self) { Text("\($0) B").tag($0) }
            }.pickerStyle(.segmented).onChange(of:r.size) { _,v in prefs.set(v,forKey:"fragment") }
            Toggle(tr("TLS kayıt parçalama","TLS record fragmentation"),isOn:$r.records)
                .onChange(of:r.records) { _,v in prefs.set(!v,forKey:"tcpOnly") }
            Text(tr("Kapalıyken TCP yazımı bölünür. Şifreli DNS için yedek çözümleyici Cloudflare.","Off splits TCP writes. Cloudflare is the fallback for encrypted DNS.")).font(.footnote).foregroundColor(.secondary)
            LabeledContent(tr("Bağlantılar","Connections"),value:String(r.count))
            LabeledContent(tr("Sunucu yanıtları","Server responses"),value:String(r.responses))
            LabeledContent(tr("Parçalanan","Fragmented"),value:String(r.split))
            LabeledContent(tr("Hatalar","Errors"),value:String(r.errors))
            if !r.failure.isEmpty { Text(r.failure).foregroundColor(.red) }
            if !r.last.isEmpty { Text(r.last).font(.caption) }
            Button(tr("Yeniden başlat","Restart")) { r.start() }.disabled(r.mode == "off")
        }
    }
}
