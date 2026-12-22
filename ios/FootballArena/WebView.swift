import SwiftUI
import WebKit
struct WebView:UIViewRepresentable{let url:URL;var zoom:Double;func makeUIView(context:Context)->WKWebView{let v=WKWebView();v.allowsBackForwardNavigationGestures=true;v.scrollView.alwaysBounceVertical=true;v.load(URLRequest(url:url));return v};func updateUIView(_ v:WKWebView,context:Context){v.pageZoom=zoom;if v.url?.absoluteString != url.absoluteString{v.load(URLRequest(url:url))}}}
