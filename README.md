# scrcpy Control Center 📱

A lightweight, zero-dependency local desktop GUI for managing Android devices and launching `scrcpy` mirroring sessions. Built entirely using Node.js standard libraries (no `node_modules` or `npm install` bloat) and a modern glassmorphism frontend.

Supports **both macOS and Windows** natively.

## Screenshoot

<img width="1124" height="883" alt="image" src="https://github.com/user-attachments/assets/916916c5-a8f2-491c-afc4-3977bc31b510" />

---

## Key Features

- 🖥️ **Standalone App Window**: Launches in Chrome standalone App Mode (no address bar, search bar, or tabs) for a native desktop application experience.
- ⚡ **Auto-Discovery**: Polling mechanism automatically updates the list when you connect/disconnect devices (USB or Wireless).
- 📶 **One-Click Wireless Connection**: Toggle USB devices into wireless TCP/IP mode and connect to them over Wi-Fi instantly.
- ⚙️ **Custom scrcpy Profiles**: Adjust resolution, video bitrate, frame rates, mute audio, stay awake, show touches, or turn off the physical screen before starting mirroring sessions.
- 📜 **Live Activity Feed**: Embedded console output details all background `adb` execution logs and states.

---

## System Requirements

Before using this application, ensure you have the following prerequisites installed on your machine:

| Requirement | macOS Installation | Windows Installation |
| :--- | :--- | :--- |
| **Node.js** | Install via [nodejs.org](https://nodejs.org) or `brew install node` | Install via [nodejs.org](https://nodejs.org) |
| **scrcpy** | `brew install scrcpy` (automatically installs `adb` dependency) | Install via [scrcpy releases](https://github.com/Genymobile/scrcpy) & add to PATH |
| **Google Chrome** | Installed in `/Applications/Google Chrome.app` (optional, falls back to default browser) | Standard install path (optional, falls back to default browser) |

---


## How to Run

Clone the repository to your local machine, open your command-line interface, and run:

###  On macOS

You can launch the app via three methods:

1. **Terminal Command**:
   ```bash
   cd scrcpy-gui
   ./start.sh
   ```
2. **Double-click Finder**:
   Open the folder in Finder and double-click `start.sh`.
3. **Globally from Terminal** (Optional):
   Add this to your `~/.zshrc` profile to run it with the command `scrcpy-gui` from any path:
   ```bash
   scrcpy-gui() {
       (cd /path/to/your/scrcpy-gui && ./start.sh)
   }
   ```
   *To stop the local server, press `Ctrl + C` in the Terminal window.*

### ❖ On Windows

1. Ensure `adb` and `scrcpy` are added to your Windows system Environment Variables (`PATH`).
2. Run the batch launcher:
   - **Command Prompt**:
     ```cmd
     cd scrcpy-gui
     start.bat
     ```
   - **Double-click Explorer**:
     Double-click `start.bat` in Windows File Explorer.
3. *To stop the local server, press `Ctrl + C` in the Command Prompt window.*

---

## How It Works Under the Hood

1. **Zero dependencies**: Serving assets is handled via standard Node.js `http` and `fs` modules.
2. **Device Discovery**: The backend calls `adb devices -l` and parses the serials, models, and connection type (USB vs. Wireless).
3. **Decoupled Mirroring**: Spawns `scrcpy` as a detached subprocess so closing the browser/GUI won't terminate active mirroring screens (and vice-versa).
4. **App Mode**: Leverages Chrome's `--app=http://localhost:3000` CLI argument to render a clean, borderless standalone desktop window frame.

---

## License

This project is open-source and available under the [MIT License](LICENSE).
