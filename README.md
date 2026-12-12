# yapped

**Spotify Wrapped, but for your AI chats.**

Drop in your Claude or ChatGPT export and it texts you back your year of talking to AI, one message at a time. It all runs in your browser, so your chats never leave your device.

![Day 2: busiest hour and day, and the 3am yapper callout](docs/day2.png)

## Use it

1. Export your data
   - **Claude:** Settings → Privacy → Export data
   - **ChatGPT:** Settings → Data controls → Export data
2. Unzip it and drop `conversations.json` onto the page.

No export? Hit **Try sample data**. It's made-up chats, not anyone's real ones.

Hours, days and streaks use your browser's time zone, so the sample data looks different depending on where you open it.

Run it locally: `python3 -m http.server` in this folder, then open http://localhost:8000.

## Building in public 🛠️

| Day | What shipped |
|---|---|
| 1 ✅ | Reads Claude and ChatGPT exports, shows your basic counts ([screenshot](docs/day1.png)) |
| 2 ✅ | Busiest hour and day as little bar charts, longest streak, please/thanks/sorry counts, 3am yapper callout ([screenshot](docs/day2.png)) |
| 3 | Wrapped-style swipeable slides |
| 4 | Download a share card |
| 5 | Polish + live on GitHub Pages |

Built by [@SinghRohaan](https://github.com/SinghRohaan), who talks to Claude most of the time. Claude helped build this, fittingly.
