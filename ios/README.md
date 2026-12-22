# Football Arena iOS

This is the native SwiftUI iOS client. The repository includes `project.yml`; XcodeGen can generate `FootballArena.xcodeproj` automatically.

Requirements: Xcode 15+, iOS 16+. GitHub Actions uses the `ios-altstore.yml` workflow to generate an unsigned IPA artifact. Download that artifact and install it with AltStore, which signs it with your Apple ID.

The app uses `WKWebView` panes and shares the same site list and visual colors as Android. iOS does not support the Windows/Android GoodbyeDPI implementation; the iOS target uses normal HTTPS/WebKit networking.
