import Network
import WebKit
import SwiftUI

final class Routing: ObservableObject {
    static let shared = Routing()
    @Published var mode = prefs.string(forKey:"routing") ?? "auto"
    @Published var ready = false
    @Published var failure = ""
    @Published var size = prefs.integer(forKey:"fragment") == 0 ? 16 : prefs.integer(forKey:"fragment")
    @Published var records = !prefs.bool(forKey:"tcpOnly")
    @Published var count = 0
    @Published var responses = 0
    @Published var split = 0
    @Published var errors = 0
    @Published var last = ""
    private var listener: NWListener?
    private let password = UUID().uuidString
    fileprivate var tunnels = [UUID:Tunnel]()
    fileprivate var learned = [String:Date]()
    fileprivate let dns = NWParameters.PrivacyContext(description:"Arena pages")
    init() {
        dns.requireEncryptedNameResolution(true,fallbackResolver:.https(URL(string:"https://cloudflare-dns.com/dns-query")!,serverAddresses:[]))
        start()
    }
    func select(_ value:String) {
        guard value != mode else { return }
        let restart = value == "off" || !ready
        mode = value
        prefs.set(value,forKey:"routing")
        learned.removeAll()
        if restart { start() }
    }
    func start() {
        listener?.cancel()
        listener = nil
        failure = ""
        ready = false
        let store = WKWebsiteDataStore.default()
        store.proxyConfigurations = []
        guard mode != "off" else { return }
        do {
            let p = NWParameters.tcp
            p.requiredLocalEndpoint = .hostPort(host:"127.0.0.1",port:.any)
            let server = try NWListener(using:p)
            listener = server
            server.stateUpdateHandler = { [weak self,weak server] state in
                guard let self, let server, self.listener === server else { return }
                switch state {
                case .ready:
                    guard let port = server.port else { return }
                    var proxy = ProxyConfiguration(httpCONNECTProxy:.hostPort(host:"127.0.0.1",port:port))
                    proxy.applyCredential(username:"arena",password:self.password)
                    proxy.allowFailover = true
                    store.proxyConfigurations = [proxy]
                    self.ready = true
                case .failed(let e):
                    store.proxyConfigurations = []
                    self.ready = false
                    self.failure = e.localizedDescription
                default: break
                }
            }
            server.newConnectionHandler = { [weak self,weak server] c in
                guard let self, let server, self.listener === server, self.tunnels.count < 64 else { c.cancel(); return }
                let t = Tunnel(c,self)
                self.tunnels[t.id] = t
                t.start(self.password)
            }
            server.start(queue:.main)
        } catch { failure = error.localizedDescription }
    }
}

private final class Tunnel {
    let id = UUID()
    let client: NWConnection
    unowned let router: Routing
    var remote: NWConnection?
    var host = ""
    var hello = Data()
    var fragmented = false
    var streaming = false
    var closed = false
    init(_ c:NWConnection,_ r:Routing) { client = c; router = r }
    func finish(_ error:String? = nil) {
        guard !closed else { return }
        closed = true
        if let error { router.errors += 1; router.last = host + " · " + error }
        client.cancel()
        remote?.cancel()
        router.tunnels[id] = nil
    }
    func start(_ password:String) {
        client.start(queue:.main)
        DispatchQueue.main.asyncAfter(deadline:.now()+22) { [weak self] in
            if let self, !self.streaming { self.finish("Timeout") }
        }
        header(Data(),"Basic " + Data("arena:\(password)".utf8).base64EncodedString())
    }
    func send(_ data:Data,to c:NWConnection,then:@escaping (Tunnel)->Void) {
        c.send(content:data,completion:.contentProcessed { [weak self,weak c] e in
            guard let self, !self.closed, let c, c === self.client || c === self.remote else { return }
            if let e, c === self.remote, !self.streaming { self.retry(e.localizedDescription) }
            else if let e { self.finish(e.localizedDescription) } else { then(self) }
        })
    }
    func header(_ prior:Data,_ auth:String) {
        client.receive(minimumIncompleteLength:1,maximumLength:8192) { [weak self] data,_,_,_ in
            guard let self, let data, !data.isEmpty, prior.count < 16384 else { self?.finish(); return }
            let bytes = prior + data
            guard let end = bytes.range(of:Data("\r\n\r\n".utf8)) else { self.header(bytes,auth); return }
            let lines = String(decoding:bytes[..<end.lowerBound],as:UTF8.self).components(separatedBy:"\r\n")
            let parts = lines[0].split(separator:" ")
            guard parts.count == 3, parts[0] == "CONNECT", parts[1].hasSuffix(":443") else { self.finish(); return }
            guard lines.contains(where: { line in
                let pair = line.split(separator:":",maxSplits:1)
                return pair.count == 2 && pair[0].lowercased() == "proxy-authorization" && pair[1].trimmingCharacters(in:.whitespaces) == auth
            }) else {
                self.send(Data("HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm=\"Arena\"\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".utf8),to:self.client) { $0.finish() }
                return
            }
            self.host = parts[1].dropLast(4).lowercased()
            guard !self.host.isEmpty, self.host.count <= 253 else { self.finish(); return }
            self.router.count += 1
            self.hello = Data(bytes[end.upperBound...])
            self.send(Data("HTTP/1.1 200 Connection Established\r\n\r\n".utf8),to:self.client) { $0.readHello() }
        }
    }
    func readHello() {
        if hello.count >= 5 {
            let length = Int(hello[3])*256 + Int(hello[4])
            guard hello[0] == 22, length > 0, length <= 16384 else { finish("TLS"); return }
            if hello.count >= length + 5 {
                let known = (router.learned[host] ?? .distantPast) > Date()
                connect(router.mode == "always" || known)
                return
            }
        }
        client.receive(minimumIncompleteLength:1,maximumLength:32768) { [weak self] data,_,_,_ in
            guard let self, let data, !data.isEmpty else { self?.finish(); return }
            self.hello.append(data)
            self.readHello()
        }
    }
    func connect(_ split:Bool) {
        fragmented = split
        let p = NWParameters.tcp
        p.setPrivacyContext(router.dns)
        (p.defaultProtocolStack.transportProtocol as? NWProtocolTCP.Options)?.noDelay = true
        let c = NWConnection(host:NWEndpoint.Host(host),port:443,using:p)
        remote = c
        c.stateUpdateHandler = { [weak self,weak c] state in
            guard let self, let c, self.remote === c, !self.closed else { return }
            switch state {
            case .ready:
                c.stateUpdateHandler = nil
                if split { self.router.split += 1 }
                let pieces = self.parts()
                self.write(pieces,0,c)
            case .failed(let e): self.retry(e.localizedDescription)
            default: break
            }
        }
        c.start(queue:.main)
        DispatchQueue.main.asyncAfter(deadline:.now()+8) { [weak self,weak c] in
            if let self, let c, self.remote === c, !self.streaming, !self.closed { self.retry("Timeout") }
        }
    }
    func parts() -> [Data] {
        guard fragmented else { return [hello] }
        let end = 5 + Int(hello[3])*256 + Int(hello[4])
        let size = max(8,min(64,router.size))
        if !router.records { return [Data(hello.prefix(size)),Data(hello.dropFirst(size))] }
        var result = Data()
        for i in stride(from:5,to:end,by:size) {
            let n = min(size,end-i)
            result.append(contentsOf:[22,hello[1],hello[2],0,UInt8(n)])
            result.append(hello[i..<i+n])
        }
        result.append(hello.dropFirst(end))
        return [result]
    }
    func write(_ parts:[Data],_ i:Int,_ c:NWConnection) {
        if i < parts.count {
            send(parts[i],to:c) { $0.write(parts,i+1,c) }
            return
        }
        c.receive(minimumIncompleteLength:1,maximumLength:65536) { [weak self,weak c] data,_,_,_ in
            guard let self, let c, self.remote === c, !self.closed else { return }
            guard let data,!data.isEmpty else { self.retry("No response"); return }
            if data.first == 21 && self.canRetry { self.retry("TLS alert"); return }
            self.router.responses += 1
            self.streaming = true
            if self.fragmented && data.first == 22 { self.router.learned[self.host] = Date().addingTimeInterval(14400) }
            self.hello = Data()
            self.send(data,to:self.client) { t in t.pump(c,t.client) }
            self.pump(self.client,c)
        }
    }
    // Never replay a buffer containing additional records (including 0-RTT data).
    var canRetry: Bool {
        !fragmented && router.mode == "auto" && hello.count > 5 && hello[5] == 1 &&
            hello.count == 5 + Int(hello[3])*256 + Int(hello[4])
    }
    func retry(_ error:String) {
        remote?.cancel()
        if canRetry { connect(true) }
        else { router.learned[host] = nil; finish(error) }
    }
    func pump(_ from:NWConnection,_ to:NWConnection) {
        from.receive(minimumIncompleteLength:1,maximumLength:65536) { [weak self] data,_,_,_ in
            guard let self, let data,!data.isEmpty else { self?.finish(); return }
            self.send(data,to:to) { $0.pump(from,to) }
        }
    }
}
