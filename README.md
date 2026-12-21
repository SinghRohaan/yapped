<p align="center">
  <img src="docs/hero.png" width="100%" alt="Yapped: how much did you yap at AI this year? A chat thread that says 4,312 messages, 38 of them just said please, and gives you an AI personality: The Midnight Debugger." />
</p>

**Spotify Wrapped, but for your AI chats.** Drop in your Claude or ChatGPT export and Yapped texts you back your year, one message at a time. It all runs in your browser, so your chats never leave your device.

## See it work

<p align="center">
  <img src="docs/demo.gif" width="100%" alt="Demo with sample chats: message counts, top topics, busiest hour and day, late nights, how often you said please, your AI personality, and a share card at the end." />
</p>

## What it tells you

| | |
|---|---|
| **How much** | Chats, messages, words, and the one conversation that got out of hand |
| **When** | Your busiest hour and day, your longest streak, and whether you're a 3am yapper |
| **What about** | Your top five topics and the opening line you keep using |
| **How you talk** | Every please, thanks and sorry, plus your AI personality |

Then it makes a card to post, or to send to the group chat and deny everything.

<p align="center">
  <img src="docs/day4.png" width="360" alt="The share card, styled like a phone chat: 301 messages sent, a 3 day longest streak, busiest hour 10am, and the personality The One-Word Prompter" />
</p>

## Get yours

1. **Ask for your data.** In Claude: Settings → Privacy → Export data. In ChatGPT: Settings → Data controls → Export data.
2. **Unzip the download** and find `conversations.json`.
3. **Drop it on the page.**

```bash
git clone https://github.com/SinghRohaan/yapped
cd yapped
python3 -m http.server
```

Open http://localhost:8000. No export yet? Choose **Try it with sample chats**. They're made up, and hours and streaks follow your own time zone.

## Under the hood

Plain HTML, CSS and JavaScript. No framework, no build step, no backend, no API keys.

| File | Job |
|---|---|
| [`parse.js`](parse.js) | Reads both export formats and works out every stat |
| [`app.js`](app.js) | Turns the stats into a conversation and paces the messages |
| [`card.js`](card.js) | Draws the 1080×1350 share card |
| [`sample/`](sample) | Made-up chats for trying it out |

The whole product is a chat thread, so the design only has chat parts: blue bubbles for you, white for the AI, and a yellow highlighter for the numbers that hurt.

<details>
<summary><b>How it was built, day by day</b></summary>
<br>

| Day | What shipped |
|---|---|
| 1 | Reads Claude and ChatGPT exports, shows basic counts ([screenshot](docs/day1.png)) |
| 2 | Busiest hour and day, longest streak, manners, 3am callout ([screenshot](docs/day2.png)) |
| 3 | Topics, opening line, AI personality, skip to the end ([screenshot](docs/day3.png)) |
| 4 | Share card, share text, link previews ([card](docs/day4.png)) |
| 5 | Keyboard and screen reader support, 360px phones, clearer errors ([screenshot](docs/day5.png)) |

</details>

---

Not affiliated with Spotify, Anthropic or OpenAI. Built by [@SinghRohaan](https://github.com/SinghRohaan), who talks to Claude most of the time.

<p align="center">
  <img src="docs/intern.gif" width="78" alt="A pixel golden retriever wearing an intern badge" /><br>
  <sub>Reviewed by the intern. His AI personality came back as "Good Boy".</sub>
</p>
