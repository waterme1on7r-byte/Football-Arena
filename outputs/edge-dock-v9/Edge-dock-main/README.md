# Edge Dock

Edge Dock is a glass-style sticky note dock for Windows and macOS. Capture ideas with a global shortcut, organize notes into folders, and see checklist progress and deadlines at a glance.

## Install

Download the installer for your platform from [GitHub Releases](https://github.com/dev-howl/Edge-dock/releases).

- **Windows (x64)** uses an NSIS `.exe` installer.
- **macOS (Intel and Apple Silicon)** uses one universal `.dmg` for both architectures.

## Run from source

```sh
npm install
npm start
```

## Test

```sh
npm test
```

## Build installers

Build each installer on its corresponding operating system.

| Platform | Command |
| --- | --- |
| Windows | `npm run dist -- --win nsis --x64 --publish never` |
| macOS | `npm run dist -- --mac dmg --universal --publish never` |

The **Build and publish installers** GitHub Actions workflow builds from an existing release tag, verifies the packaged architectures, and attaches the two installers to that release.

## Use

- Press Ctrl/⌘+Shift+N or open Quick Capture from the dock. Choose **Note** or **Checklist**, enter a title, and press Enter.
- Add a divider from the plus menu and drag it between dock items. Right-click it to remove it.
- Open a folder to browse its notes in Split Preview. Edit note text and check off tasks directly in the preview. The bottom expand strip opens the full-size editor. Folder note icons stack beneath their folder.
- Use the pencil to edit a note's title, folder, deadline, icon, or color. Resize the note from its corner and add images using the picker, clipboard, or drag and drop. Double-click an image to preview or copy it at full size.
- Click a folder's name to rename it, or click its icon to choose a new icon and color.
- Rings are yellow for notes and purple for checklists, and reminders are red; edit an item to change its color. Checklist rings show completed tasks, and folder rings combine checklist progress across their notes. A clock badge marks a deadline.
- Use Settings for dock position and size, peek mode, always on top, glass opacity, title blur, and start at login. Glass opacity runs from frosted, blurred glass at 0% to solid black at 100%.
- Press the blue search button above the plus button to search notes and folders, or just start typing.
- Settings > Updates shows the installed version and checks GitHub Releases for a newer one, automatically at launch unless you turn that off. A blue dot on the settings icon marks an available update. **Download & install** fetches and prepares the update in the background, then the button becomes **Restart**. One click on Restart installs it and reopens Edge Dock (a silent installer on Windows, an app swap on macOS). The release must contain the `windows-x64.exe` and `macos-universal.dmg` files that the installer workflow attaches.
- Icons include the letters A to Z and the numbers 0 to 9.
- Add a reminder from the plus menu or open Reminders from the bell or tray. Add a name, details, a local date and time, and any extra alarms. Due alerts can be completed, snoozed for 15 minutes, or closed while leaving the reminder pending.
- Notification settings control sound (Edge Dock plays its own chime, `assets/ping.wav`, regenerated with `node tools/generate-ping.js`), and the **Test** button shows a sample alert. They also control which displays dim, and the report schedules. The defaults are a daily morning list at 08:00, a Monday weekly plan at 08:00, and a daily evening review at 20:00. Keep Edge Dock running in the tray for on-time delivery. Missed alerts are checked when the app resumes or restarts.
- On first run Edge Dock fills itself with lorem ipsum samples (two folders, a note, a checklist and reminders) so you can try everything. Delete `notes.json` and `reminders.json` in the user data directory to see them again.
- Notes, images, and preferences are stored locally in `notes.json` in the app's user data directory. The tray or menu bar provides Show dock, Quick capture, and Quit.
