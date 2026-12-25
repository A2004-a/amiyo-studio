# Amiyo Studio 1.1.0: audit, comparison and improvement list

25 December 2026. Findings come from driving the real app on an Apple Silicon Mac with real clicks, drags, files and exports. "In code" means the feature exists but was not exercised in this audit.

## 1. Every area, one by one

| # | Area | What was found in 1.0.0 | State in 1.1.0 |
|---|---|---|---|
| 1 | First launch | A tour covered the editor | **Fixed.** The tour opens only from Help |
| 2 | Trimming | The right trim handle sat after the clip title, so clip ends could not be trimmed | **Fixed.** Handles sit on both clip edges |
| 3 | Undo | A new project started with 4 "Add track" steps to undo | **Fixed.** A new project starts with an empty history |
| 4 | Mac behaviour | No menu bar, so Cmd+C, Cmd+V and Cmd+Q did not work; window size was forgotten | **Fixed.** Native menus, native title bar, window size remembered |
| 5 | Stock media | Only colour backgrounds; other sites opened as web pages | **Added.** Search 10 engines inside the editor |
| 6 | Timeline speed | See section 2 | **Improved** |
| 7 | Interface | Overlapping labels, three zoom controls, two playhead bubbles, unnamed tracks, buttons covering thumbnails | **Fixed.** One consistent layout |
| 8 | Export | Presets stopped at 1080p | **Added.** 2K and 4K (H.264) |
| 9 | Tests | "100% passing" tests only searched the source for words | **Added.** 7 checks that drive the real app (`npm run test:e2e`) |
| 10 | Desktop engine | Electron 33 | **Updated** to Electron 45 |
| 11 | Import, split, move, play, save and reopen | Worked | Works, now covered by tests |
| 12 | Captions, stabiliser, chroma key, multicam, scopes, LUTs, ducking, noise reduction | In code | In code, not quality-tested |
| 13 | ProRes and some HEVC files | The browser engine cannot decode ProRes | **Still weak** |
| 14 | Colour depth | 8-bit canvas pipeline | **Still weak** |
| 15 | Code structure | About 90,000 lines in 11 files, with add-ons wrapping each other | **Still weak.** This limits how fast the timeline can get |

## 2. Speed, before and after

Test project: 240 clips on 6 tracks.

| Measure | 1.0.0 | 1.1.0 |
|---|---|---|
| One edit | about 47 ms | 14 to 17 ms |
| Zooming the timeline | 46 fps, worst frame 134 ms | 60 fps, worst frame 18 to 33 ms |
| Playback | 60 fps | 60 fps |
| Jump to an exact frame | about 50 ms | about 50 ms, no change |
| Timeline scrolling by itself during playback | 59 fps | 53 to 55 fps, slightly worse |

Installed app: ready in about 5 seconds the first time and 1 second after that, an 18-second 720p project exports to MP4 in about 3 seconds, and it uses about 10% of one CPU core when idle.

So editing and zooming are clearly smoother, but "zero lag" is not literally true: exact-frame jumps wait for the video decoder.

## 3. Compared with other editors

| | Amiyo Studio | DaVinci Resolve | Premiere | Final Cut Pro | CapCut |
|---|---|---|---|---|---|
| Price | Free, MIT licence | Free; Studio $295 once [1] | $22.99 a month [2] | $299.99 once, or $12.99 a month in a bundle [2] | Free tier; sources disagree on the Pro price |
| Largest export | 4K, H.264 | Free: 4K at 60 fps; Studio: up to 32K [3] | Not checked | Not checked | Not checked |
| Colour depth | 8-bit | Free: 8-bit; Studio: 10-bit [3] | Not checked | Not checked | Not checked |
| Noise reduction | Audio, in code | Video, Studio only [3] | Not checked | Not checked | Not checked |
| Automatic captions | On this device, after a one-time model download | Yes [5] | Yes, with translation [4] | Yes [5] | Yes [6] |
| Stock search | 10 engines, licence shown on every result | Not checked | Not checked | Not checked | Not checked |
| Runs in a browser | Yes | Not checked | Not checked | Not checked | Not checked |

**Where Amiyo Studio is strong:** free, private, works in a browser, several stock sources in one search.
**Where the others are clearly ahead:** colour depth, professional formats, and years of reliability on long projects.

Resolve limits come from articles about versions 18 and 19, so check Blackmagic's site for the current ones.

## 4. Search engines added

Press ⇧⌘F or the search button in the top bar.

- **Work straight away:** Openverse, Wikimedia Commons, Internet Archive, NASA, Cleveland Museum of Art
- **Need a free key from their website:** Pexels, Pixabay, Unsplash, Freesound, GIPHY. Keys are stored encrypted on the computer
- **Open in your web browser:** YouTube (Creative Commons), Google, Bing, DuckDuckGo, Vimeo, Coverr, Mixkit, Flickr, Free Music Archive, Pixabay Music, ccMixter

Items whose licence forbids editing are hidden, non-commercial ones are labelled, and "Copy credits" writes the attribution list.

## 5. What to improve next, in order

1. **Sign and notarise the Mac app.** Needs a paid Apple Developer account. Until then, other Macs warn on first open.
2. **Native decoding (FFmpeg) on desktop** for ProRes and HEVC. The largest gap for camera footage.
3. **10-bit colour**, using a WebGPU pipeline.
4. **Merge the stacked add-ons** in `renderInspector` (62 layers) and `importFiles` (about 20). This is what further speed depends on.
5. **Test long projects:** an hour or more, with 4K sources.
6. **Quality-test the features marked "in code"** in row 12.
7. **Keep panel layout between launches.** A start-up script in `index.html` clears it.

## 6. Not verified

- The five engines that need a key were tested with simulated answers, not their live services.
- Search was checked live for video on Wikimedia Commons, Internet Archive and NASA. Downloading a real file from any engine was tested only with simulated files.
- The Intel half of the Mac app was built but not run.
- Windows, Linux and Android were not built or run. The Android copy of the app has not been updated with these changes.

## Sources

1. [Videomaker: DaVinci Resolve 21](https://www.videomaker.com/news/davinci-resolve-21-launches-early-with-massive-ai-upgrades/)
2. [TechRadar: best video editing software](https://www.techradar.com/nz/best/best-video-editing-software)
3. [Adorama: Resolve Free vs Studio](https://www.adorama.com/alc/davinci-resolve-free-studio)
4. [Adobe: Speech to Text](https://adobe.com/products/premiere/explore/speech.html)
5. [Larry Jordan: captioning in Final Cut Pro 11, Premiere Pro 2025 and Resolve 20](https://larryjordan.com/articles/comparing-captioning-in-final-cut-pro-11-premiere-pro-2025-resolve-20/)
6. [CapCut: auto captions](https://www.capcut.com/resource/auto-generate-captions-premiere-pro)
