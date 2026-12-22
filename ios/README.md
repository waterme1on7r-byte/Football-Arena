# Football Arena iOS

This is the native SwiftUI iOS client. The repository includes `project.yml`; XcodeGen can generate `FootballArena.xcodeproj` automatically.

Requirements: Xcode 15+, iOS 17+. GitHub Actions uses the `ios-altstore.yml` workflow to generate an unsigned IPA artifact. Download that artifact and install it with AltStore, which signs it with your Apple ID.

The iOS network settings control an app-local HTTPS CONNECT listener for WebKit. It requests encrypted DNS with Cloudflare as fallback. Direct mode removes the proxy. System media players and non-TCP traffic may use separate paths.
