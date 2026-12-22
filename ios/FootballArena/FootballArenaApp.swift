import SwiftUI
@main struct FootballArenaApp: App { @StateObject private var model = ArenaModel(); var body: some Scene { WindowGroup { ContentView().environmentObject(model) } } }
