# yapped

**Spotify Wrapped, but for your AI chats.**

Drop in your Claude or ChatGPT export and it texts you back your year of talking to AI, one message at a time. Impatient? Hit **Skip to the end**. At the end it sends you a share card to download, plus a line of text to copy. It all runs in your browser, so your chats never leave your device.

![Day 4: the share card, a phone-screenshot-style chat with messages sent, longest streak, busiest hour and your AI personality](docs/day4.png)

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
| 3 ✅ | Top topics as reply chips, your most-used opening line, an AI personality label, and a Skip to the end button ([screenshot](docs/day3.png)) |
| 4 ✅ | A 1080×1350 share card drawn on canvas (messages sent, two more stats, your AI personality) to download, a Copy share text button, and link previews ([card](docs/day4.png)) |
| 5 ✅ | Works by keyboard and screen reader, fits 360px phones, errors that tell you how to fix them, and a GitHub Pages deploy workflow ([screenshot](docs/day5.png)) |

Built by [@SinghRohaan](https://github.com/SinghRohaan), who talks to Claude most of the time. Claude helped build this, fittingly.
