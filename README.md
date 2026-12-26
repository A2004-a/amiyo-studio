<p align="center">
  <img src="assets/icons/icon-192.png" width="96" height="96" alt="Amiyo Studio logo">
</p>

<h1 align="center">Amiyo Studio</h1>

<p align="center">
  <strong>A free, open source video editor that works on your own computer.</strong><br>
  Mac, Windows, Linux and any modern browser. No account, no watermark, no upload.
</p>

<p align="center">
  <a href="https://github.com/A2004-a/amiyo-studio/actions/workflows/ci.yml"><img src="https://github.com/A2004-a/amiyo-studio/actions/workflows/ci.yml/badge.svg" alt="Checks"></a>
  <img src="https://img.shields.io/badge/version-1.6.0-f0834a" alt="Version 1.6.0">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

<p align="center">
  <a href="#download">Download</a> ·
  <a href="#install-from-the-terminal">Install</a> ·
  <a href="#what-you-can-do">Features</a> ·
  <a href="#terminal-commands">Terminal commands</a> ·
  <a href="#keyboard-shortcuts">Shortcuts</a> ·
  <a href="#build-an-installer">Build</a>
</p>

![The Amiyo Studio editor with a sunset video, a title, captions and a multi-track timeline](docs/screenshots/editor.jpg)

## Download

| System | Download | Size | Works on |
|---|---|---|---|
| **Mac** | [**Amiyo-Studio-mac.dmg**](https://github.com/A2004-a/amiyo-studio/releases/latest/download/Amiyo-Studio-mac.dmg) | 229 MB | macOS 13 or later, Apple silicon and Intel |
| **Windows** | [**Amiyo-Studio-win-x64.exe**](https://github.com/A2004-a/amiyo-studio/releases/latest/download/Amiyo-Studio-win-x64.exe) | 125 MB | Windows 10 and 11, 64-bit |
| **Linux** | [**Amiyo-Studio-linux-x86_64.AppImage**](https://github.com/A2004-a/amiyo-studio/releases/latest/download/Amiyo-Studio-linux-x86_64.AppImage) | 130 MB | 64-bit Intel and AMD computers |
| **Android** | [**Amiyo-Studio-android.apk**](https://github.com/A2004-a/amiyo-studio/releases/latest/download/Amiyo-Studio-android.apk) | 8 MB | Android 7 or later |
| **Any browser** | [**Source code (ZIP)**](https://github.com/A2004-a/amiyo-studio/archive/refs/heads/main.zip) | | Unpack it and open `index.html` in Chrome or Edge |

These links always give you the newest version. Older versions, including the last one for 32-bit Windows (1.0.0), are on the [Releases page](https://github.com/A2004-a/amiyo-studio/releases).

- **Mac, first open:** the app is not notarised by Apple yet, so macOS blocks it once. Open **System Settings > Privacy & Security** and choose **Open Anyway**.
- **Linux, first open:** allow the file to run with `chmod +x Amiyo-Studio-linux-x86_64.AppImage`.
- **Android, updating:** if the phone refuses the new version, save your project files somewhere else before you remove the old app. Removing it deletes the projects inside it.

## Install from the terminal

### Mac and Linux

```bash
curl -fsSL https://raw.githubusercontent.com/A2004-a/amiyo-studio/main/install.sh | bash
```

### Windows

In PowerShell:

```powershell
irm https://raw.githubusercontent.com/A2004-a/amiyo-studio/main/install.ps1 | iex
```

In Command Prompt:

```cmd
curl -fsSL https://raw.githubusercontent.com/A2004-a/amiyo-studio/main/install.cmd -o "%TEMP%\amiyo.cmd" && call "%TEMP%\amiyo.cmd"
```

### From the source code

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone https://github.com/A2004-a/amiyo-studio.git
cd amiyo-studio
npm install
npm start
```

## What you can do

### Edit on many tracks

Video, sound, titles and captions each have their own tracks. Split, trim, slip, slide, ripple delete, snap, picture-in-picture, speed changes and keyframes are all there, and every step can be undone.

### Find anything with one search

Press <kbd>⌘F</kbd> (<kbd>Ctrl F</kbd> on Windows and Linux). One box finds tools, clips, sounds, looks, titles, graphics and settings, and uses them straight away.

![Searching for "sunset" shows matching filters, backgrounds, graphics and clips](docs/screenshots/search.jpg)

### Get free pictures, video and sound

Press <kbd>⇧⌘F</kbd> to search several free libraries at once and add a result to the timeline. The licence is shown on every result, and **Copy credits** writes the credit list for you.

![Stock search showing NASA nebula pictures, each with its licence](docs/screenshots/stock.jpg)

| Works straight away | Needs a free key from the website |
|---|---|
| Openverse, Wikimedia Commons, Internet Archive, NASA, Cleveland Museum of Art | Pexels, Pixabay, Unsplash, Freesound, GIPHY |

### Colour, sound and transitions

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/color.jpg" alt="Colour panel with presets and sliders"></td>
    <td width="50%"><img src="docs/screenshots/sound.jpg" alt="Sound effects panel with categories and waveforms"></td>
  </tr>
  <tr>
    <td><strong>Colour.</strong> One-click looks, exposure, contrast and temperature, LUT files, masks and green screen.</td>
    <td><strong>Sound.</strong> 218 built-in sound effects, music, voice recording, equaliser, fades and loudness.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/transitions.jpg" alt="Transitions panel with previews"></td>
    <td><img src="docs/screenshots/bright.jpg" alt="The editor in bright mode"></td>
  </tr>
  <tr>
    <td><strong>Transitions.</strong> 83 to choose from, with previews. Add one to a single cut or to every cut.</td>
    <td><strong>Bright mode.</strong> Switch between dark and bright with one click.</td>
  </tr>
</table>

### Export for where it will be watched

Presets for YouTube, Reels, Shorts, TikTok, Instagram, WhatsApp and X, or your own size up to 4K. Save as MP4, WebM, GIF, WAV, MP3 or pictures. The window checks your project first and shows the expected file size.

![Export window with presets, size choices and a readiness check](docs/screenshots/export.jpg)

### And more

- **Captions:** type them, make them from speech, or import SRT and VTT files
- **Recording:** screen, camera and voice
- **Sync:** line up sound from two recordings automatically
- **Hand over to other editors:** EDL, FCPXML, CSV, markers and chapter lists
- **Safe work:** automatic saving, saved versions and project files

## Terminal commands

From a downloaded copy, run this once so that `amiyo` works in every terminal window:

```bash
node bin/cli.js setup
```

| Command | What it does |
|---|---|
| `amiyo` | Opens the desktop app, or your browser when the app is not installed |
| `amiyo web` | Runs it in your browser (`-p 8080`, `--no-open`, `--network`) |
| `amiyo update` | Gets the latest version (`--check` only looks). It stops if you have changes of your own |
| `amiyo doctor` | Checks the setup and says how to fix what is wrong |
| `amiyo setup` | Makes `amiyo` work everywhere (`--remove` undoes it) |
| `amiyo test` | Runs the checks (`quick`, `terminal`, `app`, `pages`, `all`) |
| `amiyo build` | Makes an installer (`mac`, `win`, `linux`, `android`) |
| `amiyo version` | Shows the version |
| `amiyo help` | Shows help, or help for one command: `amiyo help web` |

`amiyo web` can only be opened from your own computer, unless you add `--network`.

<details>
<summary>Update without the <code>amiyo</code> command</summary>

Mac and Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/A2004-a/amiyo-studio/main/update.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/A2004-a/amiyo-studio/main/update.ps1 | iex
```

Windows Command Prompt:

```cmd
curl -fsSL https://raw.githubusercontent.com/A2004-a/amiyo-studio/main/update.cmd -o "%TEMP%\amiyo_update.cmd" && call "%TEMP%\amiyo_update.cmd"
```

</details>

## Keyboard shortcuts

On Windows and Linux, use <kbd>Ctrl</kbd> in place of <kbd>⌘</kbd>.

| Keys | Action |
|---|---|
| <kbd>Space</kbd> | Play or pause |
| <kbd>S</kbd> | Split at the playhead |
| <kbd>Del</kbd> / <kbd>⇧ Del</kbd> | Delete / delete and close the gap |
| <kbd>⌘Z</kbd> / <kbd>⇧⌘Z</kbd> | Undo / redo |
| <kbd>⌘D</kbd> | Duplicate the clip |
| <kbd>M</kbd> | Add a marker |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Go to the previous / next cut |
| <kbd>\</kbd> | Fit the whole timeline |
| <kbd>⌘F</kbd> / <kbd>⇧⌘F</kbd> | Search everything / search free media |
| <kbd>⌘N</kbd> / <kbd>⌘O</kbd> / <kbd>⌘S</kbd> | New project / open project / save project file |
| <kbd>⌘I</kbd> / <kbd>⌘E</kbd> | Import media / export |

## Privacy

Your videos are opened, edited and exported on your own computer. The internet is used only for things you ask for: searching free media, importing from a link, checking for updates, and online AI services if you add your own key for one.

## Build an installer

Run `npm install` first. The result is saved in `dist/`.

| For | Command | Notes |
|---|---|---|
| Mac | `npm run dist:mac` | One `.dmg` for Apple silicon and Intel |
| Windows | `npm run dist:win64` | 64-bit only |
| Linux | `npm run dist:linux` | AppImage |
| Android | `npm run build:android` | Needs Java 17 to 21 and the Android SDK |

## Project folders

```text
amiyo-studio/
├── index.html      The editor
├── js/  css/       Editor code and styles
├── desktop/        Desktop app: exports, files, media import
├── main.js         Starts the desktop app
├── terminal/       The amiyo command, one file for each command
├── android/        Android app
├── docs/           Guides, audit and screenshots
├── tests/          Checks for the app, the screens and the terminal
└── scripts/        Build helpers
```

More detail: [architecture](docs/ARCHITECTURE.md) · [what changed, and how it compares with other editors](docs/AUDIT_AND_COMPARISON.md) · [roadmap](docs/DEVELOPMENT_ROADMAP.md)

## Good to know

- Colour is 8-bit, and ProRes and some camera HEVC files may not open. DaVinci Resolve or Premiere Pro is a better choice for that kind of footage.
- The desktop app is tested mostly on Mac. Reports from Windows, Linux and Android are very welcome.

## Help out

Found a problem? [Open an issue](https://github.com/A2004-a/amiyo-studio/issues). Want to change something? Read the [contributing guide](docs/CONTRIBUTING.md), then run `npm test` before you send it.

## License

[MIT](LICENSE)
