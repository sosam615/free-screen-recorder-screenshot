# Aurum: Free Screen Recorder & Screenshot Tool for Windows

A free screen recorder and screenshot app for Windows 10 and 11. Capture any part of the screen, record video or GIF with sound, edit, blur private data and copy text from images. No account, no watermark, no time limit.

## ⬇️ Download (quick install)

| File | What it is |
|---|---|
| **[Aurum-Screen-Recorder-Setup.exe](https://github.com/sosam615/free-screen-recorder-screenshot/releases/latest/download/Aurum-Screen-Recorder-Setup.exe)** | Installer (recommended) |
| [Aurum-Screen-Recorder-Portable.zip](https://github.com/sosam615/free-screen-recorder-screenshot/releases/latest/download/Aurum-Screen-Recorder-Portable.zip) | No install: unzip and run `Aurum.exe` |
| [SHA256SUMS.txt](https://github.com/sosam615/free-screen-recorder-screenshot/releases/latest/download/SHA256SUMS.txt) | Checksums |

Or paste into PowerShell:

```powershell
$f="$env:TEMP\Aurum-Setup.exe"; iwr https://github.com/sosam615/free-screen-recorder-screenshot/releases/latest/download/Aurum-Screen-Recorder-Setup.exe -OutFile $f; & $f
```

> The installer is not code-signed, so Windows SmartScreen may warn you. Choose **More info → Run anyway**.

![Aurum home screen: screenshot and screen recording tools](docs/screenshots/home.png)

## 📸 Screenshot
- Region, full screen, window, active window, all displays, free-form shape
- Scrolling capture for long pages
- Delayed capture (3, 5 or 10 seconds) and repeat last region
- `PrintScreen` and fully customizable keyboard shortcuts

![Screenshot editor with arrows, step numbers and blur](docs/screenshots/editor.png)

## 🎥 Screen recorder
- Record a region, a window or the full screen to **MP4** or **GIF**
- System audio and microphone, optional webcam
- Show mouse clicks and keystrokes, draw on screen while recording, pause and resume
- Built-in video editor: trim, speed, crop, auto-zoom on clicks, subtitles

## ✏️ Edit and share
- Arrows, shapes, pen, highlighter, text, speech bubbles, step numbers
- Blur, pixelate and redact private information
- Backgrounds, shadows and window frames; export to PNG, JPG, WebP or PDF

![Beautify a screenshot with backgrounds and frames](docs/screenshots/beautify.png)

## 🧰 Extras
- Offline OCR (copy text from images, English and Hebrew)
- QR code scanner, colour picker, screen ruler, pin an image on top
- Searchable capture library
- Optional AI features (you add your own API key; only then is data sent to the AI provider)
- Works with Claude through MCP
- English and Hebrew interface

![Capture library](docs/screenshots/library.png)
![Keyboard shortcuts](docs/screenshots/shortcuts.png)

## Keyboard shortcuts
| Action | Keys |
|---|---|
| Screenshot of a region | `PrintScreen` |
| Full screen / window | `Ctrl+PrintScreen` / `Alt+PrintScreen` |
| Scrolling capture | `Ctrl+Shift+PrintScreen` |
| Record region / full screen / GIF | `Ctrl+Shift+R` / `Ctrl+Alt+R` / `Ctrl+Shift+G` |

If `PrintScreen` opens the Windows Snipping Tool, turn off *Settings → Accessibility → Keyboard → Use the Print screen key to open screen capture*.

## Build from source
```bash
npm install
npm run vendor   # copies the OCR and QR engines
npm start
npm test
npm run dist     # builds the Windows installer
```

## License
ISC. The installer bundles [FFmpeg](https://ffmpeg.org) (GPL-3.0, via [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static); source: https://ffmpeg.org/download.html), [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0) and [Electron](https://electronjs.org) (MIT).
