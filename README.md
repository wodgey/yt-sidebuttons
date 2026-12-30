# yt-sidebuttons

Firefox extension: in fullscreen YouTube, mouse 4 / mouse 5 skip back / forward 10s.
Outside fullscreen they navigate back / forward as usual.

## Why
- Paging away mid-video is rarely what you want in fullscreen.
- An extension needs no separate resident listener such as an AutoHotkey script.

## How
- Firefox 162+ sends side-button events to web pages (button 3 = M4, 4 = M5).
- Calling preventDefault() on mouseup cancels the back / forward navigation.
- Listeners run in the capture phase, so they see the event before the page does.
- The extension sends YouTube's own J / L shortcuts to the player.

## Install
Download the signed .xpi from Releases and open it in Firefox.

## Limits
- Firefox 162 or newer.
- youtube.com only, not embedded players on other sites.
- Depends on YouTube's player element (movie_player) and J / L shortcuts.
