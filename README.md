# yt-sidebuttons

Firefox 162+ extension for YouTube, Prime Video (primevideo.com, amazon.co.uk) and Floatplane.

- Mouse 4 / 5 skip back / forward 3, 5 or 10s in fullscreen, or with the pointer over the video (optional).
- Middle click on the video toggles fullscreen, without auto-scroll.
- Options: swap buttons, choose skip length.

Entering fullscreen by middle click needs `full-screen-api.mouse-event-allow-left-button-only`
set to `false` in about:config. This applies to all sites.

## How
- Cancelling mouseup on buttons 3 / 4 stops Firefox navigating back / forward.
- 10s and 5s use YouTube's own shortcuts; 3s seeks the video and shows a label.
- No separate resident process.
