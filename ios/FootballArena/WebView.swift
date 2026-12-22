import SwiftUI
import WebKit

func resource(_ name: String, _ ext: String) -> String {
    Bundle.main.url(forResource:name,withExtension:ext).flatMap { try? String(contentsOf:$0,encoding:.utf8) } ?? ""
}
func prepareRules(_ done: @escaping (WKContentRuleList?) -> Void) {
    let hosts = resource("ad-hosts","txt").split(separator:"\n").compactMap { row -> String? in
        let fields = row.split(whereSeparator: { $0.isWhitespace })
        guard fields.count >= 2, ["127.0.0.1","0.0.0.0"].contains(String(fields[0])) else { return nil }
        return "*" + fields[1].lowercased()
    }
    guard !hosts.isEmpty else { done(nil); return }
    let json: [[String:Any]] = [["trigger":["url-filter":".*","if-domain":hosts] as [String:Any],"action":["type":"block"]]]
    guard let data = try? JSONSerialization.data(withJSONObject:json) else { done(nil); return }
    WKContentRuleListStore.default().compileContentRuleList(forIdentifier:"arena",encodedContentRuleList:String(decoding:data,as:UTF8.self)) { list,_ in done(list) }
}

final class Page: NSObject, ObservableObject, Identifiable, WKNavigationDelegate, WKUIDelegate {
    let id: String
    let web: WKWebView
    @Published var title: String
    @Published var location: String
    @Published var error: String?
    @Published var loading = true
    @Published var muted = false
    var popup: ((URL)->Void)?
    private var observation: NSKeyValueObservation?
    init(_ site: ArenaSite) {
        id = site.id
        title = site.name
        location = site.url
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.allowsPictureInPictureMediaPlayback = !prefs.bool(forKey:"noPiP")
        config.mediaTypesRequiringUserActionForPlayback = prefs.bool(forKey:"noAutoPlay") ? .all : []
        config.defaultWebpagePreferences.preferredContentMode = prefs.bool(forKey:"desktop") ? .desktop : .recommended
        web = WKWebView(frame:.zero,configuration:config)
        super.init()
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = !prefs.bool(forKey:"noSwipe")
        let zoom = prefs.integer(forKey:"zoomPercent")
        if (50...200).contains(zoom) { web.pageZoom = CGFloat(zoom)/100 }
        web.scrollView.contentInsetAdjustmentBehavior = .never
        observation = web.observe(\.url,options:[.new]) { [weak self] view,_ in
            if let url = view.url, url.host != nil { self?.location = url.absoluteString }
        }
    }
    func configure(_ rules: WKContentRuleList?) {
        let controller = web.configuration.userContentController
        controller.removeAllContentRuleLists()
        controller.removeAllUserScripts()
        let block = !prefs.bool(forKey:"noBlock")
        let skip = !prefs.bool(forKey:"noSkip")
        if block, let rules { controller.add(rules) }
        let key = String(decoding:try! JSONEncoder().encode(id),as:UTF8.self)
        let flags = "window.__faSiteId=\(key);window.__faAdOff=\(!skip);window.__faBlockAds=\(block);"
        let source = flags + resource("adskip","js")
        controller.addUserScript(WKUserScript(source:source,injectionTime:.atDocumentStart,forMainFrameOnly:false))
        web.evaluateJavaScript(flags + "window.__faApplyContentSettings?.({skipOff:\(!skip),blockAds:\(block)})",completionHandler:nil)
    }
    func load(_ url: URL) {
        error = nil
        loading = true
        web.load(URLRequest(url:url))
    }
    func stop() {
        web.stopLoading()
        web.pauseAllMediaPlayback(completionHandler:nil)
        web.navigationDelegate = nil
        web.uiDelegate = nil
    }
    func webView(_ view: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        loading = true
        error = nil
    }
    func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
        loading = false
        error = nil
    }
    func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError failure: Error) {
        if (failure as NSError).code == NSURLErrorCancelled { return }
        loading = false
        error = failure.localizedDescription
    }
    func webView(_ view: WKWebView, didFail navigation: WKNavigation!, withError failure: Error) {
        webView(view,didFailProvisionalNavigation:navigation,withError:failure)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loading = false
        error = tr("Sayfa kapandı","Page stopped")
    }
    func webView(_ view: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if action.navigationType == .linkActivated, let url = action.request.url, address(url.absoluteString) != nil { popup?(url) }
        return nil
    }
}
struct WebView: UIViewRepresentable {
    let page: Page
    func makeUIView(context: Context) -> WKWebView { page.web }
    func updateUIView(_ view: WKWebView,context: Context) {}
}
