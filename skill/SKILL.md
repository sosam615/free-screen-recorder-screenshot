---
name: aurum
description: Take screenshots, record the screen, read text from images (OCR, Hebrew and English), hide sensitive data, edit recordings (trim, speed, auto-zoom on clicks, subtitles) and search past captures on Windows through the Aurum app. Use whenever the user asks to capture, record, screenshot, "look at my screen", blur or redact a screenshot, extract text from a picture, make a GIF, or find an earlier screenshot.
---

# Aurum

Aurum is a Windows capture studio running on the user's PC. These tools drive it. Aurum starts by itself when a tool is called.

## Tools

| Tool | Use it for |
|---|---|
| `aurum_capture` | A screenshot. `mode`: `screen` (display under the cursor), `all` (every display), `window` (`window` = part of the title, or a handle from `aurum_list_windows`), `region` (`x,y,width,height` in physical pixels of the primary display). Returns the saved file path and the image itself, so you can look at it. Add `openEditor: true` to open the result in the editor for the user. |
| `aurum_list_windows` | Window titles, handles and bounds. Call before capturing a specific window. |
| `aurum_list_displays` | Displays, DPI scale and pixel size. Use it to build correct `region` coordinates on high-DPI screens. |
| `aurum_ocr` | Text from an image file (Hebrew + English by default). Returns the text and word boxes. |
| `aurum_read_qr` | Decode a QR code from an image file. |
| `aurum_redact` | Finds emails, phones, credit cards, Israeli ID, IBAN, IPs and API keys in a screenshot and covers them in black. Writes a new `(redacted)` file next to the original and reports what it covered. |
| `aurum_ai_describe` | AI description (or an answer to `question`) about an image. Needs an API key in Aurum settings. |
| `aurum_record_start` / `aurum_record_stop` | Screen recording to MP4, WebM or GIF. `seconds` makes it stop by itself. Capture takes a few seconds to warm up before recording begins. |
| `aurum_video_export` | Edit a recording into a new file: `start`/`end`, `speed`, `mute`, `format`, `quality`, `crop`, and `autozoom` (zooms in on the clicks the recording captured). |
| `aurum_video_subtitles` | AI subtitles for a recording, saved as `.srt`. Needs an API key. |
| `aurum_history` | Search past captures by name, tag, recognised text or AI description. |
| `aurum_open_editor` | Open an image file in the Aurum editor. |
| `aurum_status` | Is Aurum running, library size, which AI keys exist. |

## How to work

- To understand what is on the user's screen: `aurum_capture` (mode `screen`), then read the returned image. Do not guess.
- For one window, `aurum_list_windows`, then `aurum_capture` with `mode: "window"` and a title fragment.
- Before sharing or posting a screenshot that may contain private data, run `aurum_redact` and check what it reports. It is OCR based, so tell the user that text it cannot read will not be covered.
- Region coordinates are physical pixels. On a 125% or 150% display, multiply Windows' scaled sizes by the scale factor from `aurum_list_displays`.
- A recording writes `<name>.events.json` (clicks and cursor path). `aurum_video_export` with `autozoom: true` uses it.
- Never record or capture the user's screen without them asking for it. Screenshots can contain passwords and private messages: say where the file was saved, and do not send it anywhere unless asked.
- If a tool says there is no API key, the user can add one in Aurum, Settings, Artificial intelligence (a free Gemini key works). Do not ask them to paste keys into chat.
