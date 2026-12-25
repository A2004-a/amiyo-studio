# Amiyo Studio 1.6.0: audit, comparison and improvement list

25 December 2026. Findings come from driving the real app on an Apple Silicon Mac with real clicks, drags, files and exports. "In code" means the feature exists but was not exercised in this audit. Section 1b lists the second round, which tested the features one at a time; section 1f lists the terminal commands and the last untested tools, section 1e lists bright mode and the universal search, section 1d lists the tool-by-tool check, section 1c lists the export and sound effects round.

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
| 9 | Tests | "100% passing" tests only searched the source for words | **Added.** 14 checks that drive the real app (`npm run test:e2e`) |
| 10 | Desktop engine | Electron 33 | **Updated** to Electron 45 |
| 11 | Import, split, move, play, save and reopen | Worked | Works, now covered by tests |
| 12 | Captions, scopes, how good voice clean-up sounds | In code | In code, not quality-tested. The rest of this row is now tested: see 1b |
| 13 | ProRes and some HEVC files | The browser engine cannot decode ProRes | **Still weak** |
| 14 | Colour depth | 8-bit canvas pipeline | **Still weak** |
| 15 | Code structure | About 90,000 lines in 11 files, with add-ons wrapping each other | **Still weak.** This limits how fast the timeline can get |

## 1b. Second round: features tested one at a time (1.2.0)

| Area | What was wrong | State in 1.2.0 |
|---|---|---|
| Export with speed, reverse, audio effects, ducking or the limiter | Dropped, without a warning, to a live screen recording: a WebM file at about 12 pictures a second, taking as long as the video | **Fixed.** Normal MP4 with every picture. A 30-second test took 6.6 s instead of 30 s |
| Speed changes in exported sound | WAV and MP3 exports changed the pitch | **Fixed.** Pitch is kept, as in the preview |
| Colours | An old recolouring had turned blues, teals and violets orange: "Moody Blue", the blue-screen button, gradients, titles, colour bars | **Fixed** in about 150 places |
| Transitions | 9 of 83 were faulty: jumps, flashes, exact duplicates | **Fixed.** All 83 start and end clean and differ |
| Scrubbing into a transition | With short clips, the outgoing picture could be an old frame | **Fixed** |
| Panel sizes | Dragging the panel edges did nothing on desktop, and sizes were wiped at each start | **Fixed.** Drag to resize, double-click to reset, sizes are kept |
| Stabiliser | Looked at 12 pictures a second and missed hand shake | **Fixed.** Uses every picture; about 65% less jitter in the test clip (it was about 13%) |
| Reverse | Left a second copy of the sound on the timeline, or turned the sound back to forwards | **Fixed** |
| Voice-over, backgrounds, AI images, dubbing, narration | Same double-placing fault as Reverse in the code | **Changed** the same way; not run one by one |
| Smart duck, colour presets, Lift and Extract, freeze hold, loudness meter, saved timeline versions | Did not work: each called a function it could not reach | **Fixed** |
| Multicam | The wrong camera showed until the first cut, and each cut repeated the clip's fade-in | **Fixed** |
| Remove silence | Left silent slivers at the ends | **Fixed** |
| Multiply and Burn blends | Black picture when nothing was underneath | **Fixed** |
| Titles | Hint text showed through a title on an empty timeline | **Fixed** |
| LUT import, chroma key, masks, crop, 77 filters, 15 blend modes, light theme | No faults found | Works |

## 1c. Third round: export and sound effects (1.3.0)

| Area | Before | State in 1.3.0 |
|---|---|---|
| Export window | One long scroll of about 100 buttons, with Start at the bottom | **Redesigned.** Six tabs, a live picture, size and length always in view, Start always in reach |
| Sound only, GIF, picture sequence | Separate buttons elsewhere | **One switch** at the top of every export window |
| H.265 (HEVC) | Not available | **Added** on computers whose hardware can encode it, otherwise H.264. Files come out about 40% smaller |
| Loudness | Only "limit peaks" and "louder" | **Added.** −14 (YouTube, Spotify), −16 (podcasts) and −23 LUFS (TV). −14 and −23 were measured within 0.7 LU in finished files |
| File size | Only an estimate | **Added.** "Fit under" 10, 16, 25, 50, 100 MB or your own limit |
| Saving on Mac | A save dialog at the end of each export | **Changed.** Pick a folder once; files never overwrite each other |
| After an export | A text message | **Added.** Play the finished file, show it in Finder, open it |
| Opening another window from the export window | Export then refused to open, saying it was already open | **Fixed** |
| Built-in sound effects | 128, mono, uneven loudness | **218.** All in stereo with even loudness and no clicks at the ends. New groups: Horror, Game, Sci-fi, Foley |
| Sound panel | Cut-off labels, controls filled half of it | **Tidied.** Waveforms, search by everyday words, drag a sound onto the timeline |
| Timeline ruler and playhead | Drawn 48 to 60 pixels away from the clips | **Fixed**, also when the window changes size |

## 1d. Fourth round: every tool, one by one (1.4.0)

Run in the real app: 135 tools in the Tools tab, all commands in the command palette, every menu bar item, about 60 keys, 493 buttons inside the tool windows and 695 Inspector controls (video, sound and text clips).

| Area | Before | State in 1.4.0 |
|---|---|---|
| Tools that ask for a name, time or number | Failed in the Mac app ("prompt() is not supported"), for example Go to Time and Rename | **Fixed.** A small question window opens |
| Home, End, M, the Start and End buttons, preview slider, typed time | Could move the playhead to the wrong place, because the app clicked its own ruler | **Fixed.** The time is set directly. End goes to the end of the last clip |
| 12 palette commands (markers, mute, media info, Match Color and others) | "Unknown command" | **Fixed** |
| Rate stretch | Did not open from the palette: the sound engine used the same name | **Fixed** |
| Align | Put two clips of one track on top of each other | **Fixed.** Refuses with a reason; works across tracks. Distribute got the same check |
| Reverse, Voice enhance, Equalizer | Needed two or more Undos | **One Undo** |
| Voice enhance off, Equalizer off | Split the sound off a clip that had no effect | **Fixed.** Says it is already off |
| Close Gaps, Ungroup, Unlink, Solo | Reported success and added an Undo step with nothing to do | **Fixed.** Says why nothing changed |
| More Speed | Silently set 1.5× | **Fixed.** Opens the speed window |
| Core Fill, Flicker Fix, Auto Colour | Did nothing visible while the key was off | **Fixed.** They switch the key on and say so |
| ⌘X, ⌘T, F1, ↑ and ↓ | Printed in menus, did nothing | **Added.** Cut, new text, help, previous and next edit |
| Shortcut names | ⌘K and ⌘D were listed for the palette and Duplicate, but cut and add a transition | **Corrected.** Palette is ⇧⌘P, Duplicate is ⌥D. Mac symbols in menus and tools |
| ⌥⇧← and ⌥⇧→ | Three tools claimed them, so nudge never ran | **Fixed.** They nudge the clip |
| Tool windows | Opened on top of each other | **One at a time** |

## 1e. Fifth round: bright mode and one search for everything (1.5.0)

| Area | Before | State in 1.5.0 |
|---|---|---|
| Bright mode colours | Dark colours turned over by a filter: flat greys, muddy beige, several different oranges, clips and pictures in false colours in places | **New palette.** White panels, a cool grey page, one orange. Video, clips and thumbnails keep their real colours. Drawn text was measured on 25 panels, 5 Inspector tabs and the main windows; a test keeps it readable |
| Search | Separate boxes for tools, commands, each panel, stock media and shortcuts | **Added.** Search everything (Cmd+F): about 2,370 tools, panels, clip settings, media, clips, markers, sounds, looks, titles, stickers, templates, settings, export presets and shortcuts. Each search takes about 2 ms. Other spellings and small typing slips still find the right thing |
| Using results | Not available | Enter adds, applies or opens the result. Every sound, look, title, graphic, template and setting, and 721 tools, were used this way |
| Online media | A separate button | Rows at the end of every search open the stock media engines. Nothing is sent online until one is chosen. Cmd+Shift+F still opens it directly |
| Clip settings (crop, blend mode, chroma key, masks, keyframes, time remapping) | The tab that held them had been removed, so they could not be opened, and ten of their sections could not be unfolded | **Fixed.** New CLIP tab; every section opens and closes |
| Inspector tabs | Two tabs looked selected at once | **Fixed** |
| Find in timeline | Cmd+F | Now part of the search. The old window is still there as "Find in timeline" |

## 1f. Sixth round: the terminal, folders and the last untested tools (1.6.0)

| Area | What was wrong | State in 1.6.0 |
|---|---|---|
| `amiyo` | Always opened a browser, never the desktop app. The logo printed as broken characters | **Fixed.** Opens the desktop app, and the browser only when the app is not there |
| `amiyo update`, `update.sh`, `update.ps1`, `update.cmd`, installers | Threw away or overwrote your own changes (`git reset --hard`, copying the GitHub files over yours), could replace a newer copy with an older one, and said "updated" when it had failed | **Fixed.** Only moves forward. Stops, and says why, when there are changes of your own |
| Web server | One bad address crashed it. It served every file in the folder, including `.git`, to the whole network. A wrong port crashed or was ignored | **Fixed.** Only the editor's files, only this computer unless `--network` is given, clear messages |
| Wrong commands | Ignored without a word | **Fixed.** Says so and suggests the right one |
| New commands | | **Added.** `web`, `doctor`, `setup`, `test`, `build` |
| Version shown by the Windows scripts | Always 1.0.0 | **Fixed.** Read from the installed copy |
| 14 screen checks | Ran on one Windows computer only | **Fixed.** Run on any computer |
| 32-bit Windows installer | Could not be built any more: Electron no longer makes that version | **Removed** from the build and the release |
| New project | Did not exist | **Added,** with Undo. Also Open project, in the File menu, the Mac menu and search |
| Export window | Opening another export section from search closed it and only said "already open" | **Fixed** |
| Subtitle import | Showed nothing when the subtitle window had been open before | **Fixed** |
| Welcome card | Covered the picture when a project held only titles or shapes | **Fixed** |
| Pre-export check | Said 30 seconds for any shorter project | **Fixed** |

Tested for the first time and working: project file save and open, screen and camera recording (with a stand-in camera), 16 export lists (cut list, EDL, FCPXML, SRT, VTT, markers, chapters, shot list, media report), stems, MIDI, frame export, speech to text, sound sync (found a 1.50 s offset exactly), relinking, import from a link, self-tests, full screen, and live searches on the 5 engines that need no key.

## 2. Speed, before and after

Test project: 240 clips on 6 tracks.

| Measure | 1.0.0 | Now |
|---|---|---|
| One edit | about 47 ms | 14 to 17 ms |
| Zooming the timeline | 46 fps, worst frame 134 ms | 60 fps, worst frame 18 to 33 ms |
| Playback | 60 fps | 60 fps |
| Step to an exact frame | about 50 ms | about 20 ms, on a different test clip |
| Timeline scrolling by itself during playback (60 clips) | 59 fps | 60 fps, worst frame 18 ms |

Installed app: ready in about 5 seconds the first time and 1 second after that, an 18-second 720p project exports to MP4 in about 3 seconds, and it uses about 10% of one CPU core when idle.

So editing and zooming are clearly smoother, but "zero lag" is not literally true: exact-frame jumps wait for the video decoder.

## 3. Compared with other editors

| | Amiyo Studio | DaVinci Resolve | Premiere | Final Cut Pro | CapCut |
|---|---|---|---|---|---|
| Price | Free, MIT licence | Free; Studio $295 once [1] | $22.99 a month [2] | $299.99 once, or $12.99 a month in a bundle [2] | Free tier; sources disagree on the Pro price |
| Largest export | 4K, H.264 or H.265 | Free: 4K at 60 fps; Studio: up to 32K [3] | Not checked | Not checked | Not checked |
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
6. **Quality-test captions, scopes and voice clean-up** on real speech.

## 6. Not verified

- The five engines that need a key were tested with simulated answers, not their live services.
- The five engines without a key were searched live. Downloading a result from them was tested only with simulated files.
- Export was compared with the preview for 74 effects and transitions on one test clip, not on camera footage.
- The sound effects were measured (level, clicks, stereo, length), not judged by ear.
- H.265 files were checked with FFmpeg and played in the app, not on phones, TVs or other editors.
- Tools were checked for a correct, undoable result or a clear message. Buttons inside tool windows and the Inspector were checked only for errors. Those that record, export or use the network are now tested (1f), recording with a stand-in picture and sound instead of a real camera.
- The stabiliser was measured on made-up shake added to a still picture, not a hand-held recording.
- The Intel half of the Mac app was built but not run.
- The Windows and Linux installers were built on a Mac but not run. The Windows scripts (.cmd, .ps1) were changed and read through, but there was no Windows computer to run them on.
- Android was not built: it needs Java 17 and the Android SDK.

## Sources

1. [Videomaker: DaVinci Resolve 21](https://www.videomaker.com/news/davinci-resolve-21-launches-early-with-massive-ai-upgrades/)
2. [TechRadar: best video editing software](https://www.techradar.com/nz/best/best-video-editing-software)
3. [Adorama: Resolve Free vs Studio](https://www.adorama.com/alc/davinci-resolve-free-studio)
4. [Adobe: Speech to Text](https://adobe.com/products/premiere/explore/speech.html)
5. [Larry Jordan: captioning in Final Cut Pro 11, Premiere Pro 2025 and Resolve 20](https://larryjordan.com/articles/comparing-captioning-in-final-cut-pro-11-premiere-pro-2025-resolve-20/)
6. [CapCut: auto captions](https://www.capcut.com/resource/auto-generate-captions-premiere-pro)
