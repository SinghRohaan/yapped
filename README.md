# yapped

**Spotify Wrapped, but for your AI chats.**

Drop in your Claude or ChatGPT export and it texts you back your year of talking to AI, one message at a time. It all runs in your browser, so your chats never leave your device.

![Day 1](docs/day1.png)

## Use it

1. Export your data
   - **Claude:** Settings → Privacy → Export data
   - **ChatGPT:** Settings → Data controls → Export data
2. Unzip it and drop `conversations.json` onto the page.

No export? Hit **Try sample data**. It's made-up chats, not anyone's real ones.

Run it locally: `python3 -m http.server` in this folder, then open http://localhost:8000.

## Building in public 🛠️

| Day | What shipped |
|---|---|
| 1 | Reads Claude and ChatGPT exports, shows your basic counts |
| 2 | Busiest hour and day, streaks, how much you say "please" |
| 3 | Wrapped-style swipeable slides |
| 4 | Download a share card |
| 5 | Polish + live on GitHub Pages |

Built by [@SinghRohaan](https://github.com/SinghRohaan), who talks to Claude most of the time. Claude helped build this, fittingly.
