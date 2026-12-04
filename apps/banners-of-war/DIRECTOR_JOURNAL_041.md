# Director Journal 041 — WebKit Presented-Frame Measurement Feasibility

**Decision #044 — BLOCKED**  
**Research branch** `research/webkit-presented-frame-feasibility-20261204`  
**Base** `f74df2b3db3a856657e2ec94a5e4d2383651d8b5`

## Protocol findings

- The Playwright page and browser CDP APIs both returned Chromium-only errors. The patched WebKit Inspector dispatch rejected Chromium's `Page.startScreencast` and did not implement `Schema.getDomains`. [Playwright BrowserContext API](https://playwright.dev/docs/api/class-browsercontext#browser-context-new-cdp-session)
- The internal WebKit page-proxy protocol supports `Screencast.startScreencast`, `Screencast.screencastFrame` and frame acknowledgement. In Linux headless WPE, the patch takes an image from the `WebKitWebViewClient::frameDisplayed` path. The browser event carries the JPEG data, device width and device height. It carries neither a clock value nor a frame identifier. The implementation can suppress identical images and drop images under backpressure. Node receipt time is taken after image encoding and transport. It is therefore unsuitable as a presentation timestamp. [Playwright v1.55.0 browser patch](https://github.com/microsoft/playwright/blob/v1.55.0/browser_patches/webkit/patches/bootstrap.diff#L1587-L1621) · [WPE display callback in the patch](https://github.com/microsoft/playwright/blob/v1.55.0/browser_patches/webkit/patches/bootstrap.diff#L9918-L9932) · [Image delivery and dropping](https://github.com/microsoft/playwright/blob/v1.55.0/browser_patches/webkit/patches/bootstrap.diff#L11292-L11359)
- Web Inspector sends `RenderingFrame` and `Composite` through `Timeline.eventRecorded`. The start and end times are seconds on the Inspector execution stopwatch, sampled when the instrumentation record opens and closes. Empty rendering records can be discarded. These records describe engine activity and supply no presentation acknowledgement or shared ID with the WPE image event. [WebKit Inspector timestamp](https://github.com/WebKit/WebKit/blob/153da00a252619799ba4b32cd0ac6c5b8faf6a35/Source/WebCore/inspector/agents/InspectorTimelineAgent.cpp#L204-L216) · [Record completion](https://github.com/WebKit/WebKit/blob/153da00a252619799ba4b32cd0ac6c5b8faf6a35/Source/WebCore/inspector/agents/InspectorTimelineAgent.cpp#L598-L621)
- Screenshot callbacks provide image results. Even where the embedder waits for the next presentation update, the protocol response carries no corresponding presentation time and does not subscribe to all presented frames. Video timestamps belong to the capture/encoding path, which samples its own clock. Neither route provides the missing correlation. [Playwright v1.55.0 macOS screenshot path](https://github.com/microsoft/playwright/blob/v1.55.0/browser_patches/webkit/patches/bootstrap.diff#L17567-L17584) · [Encoder clock](https://github.com/microsoft/playwright/blob/v1.55.0/browser_patches/webkit/patches/bootstrap.diff#L11968-L11983)

## One runtime probe

Playwright **1.55.0**, WebKit **26.0 build 2203**, Linux x86-64 headless WPE. A local Debian 13 run used the pinned browser with its missing host WOFF2 libraries supplied in the temporary runtime directory. The 1440×900 DPR 1 page held a static image, then moved a bar using CSS for 1.5 seconds, then returned to static. The probe ran both raw inspector subscriptions and used Playwright's existing screencast ACK path.

| Signal | Total | During animation | Timestamp result |
| --- | ---: | ---: | --- |
| `Screencast.screencastFrame` | 45 distinct JPEGs | 42 | No timestamp in any payload |
| `Timeline.eventRecorded`, `RenderingFrame` | 145 | 134 | Nondecreasing instrumentation start times |
| `Timeline.eventRecorded`, `Composite` | 135 | 129 | Nondecreasing instrumentation start times |

The raw image payload contains only `data`, `deviceWidth` and `deviceHeight`. The Timeline records have no matching frame identifier. The differing counts and absence of a shared ID leave the timeline-to-image mapping unproven. No presented FPS was computed.

[Probe source](./research/webkit-presented-frames/probe.cjs) · [Original runtime receipt](./research/webkit-presented-frames/receipt.json)

Decision #043 remains qualified for Chromium under its own capture protocol. Decision #044 closes this measurement attempt at the pinned WebKit protocol boundary.
