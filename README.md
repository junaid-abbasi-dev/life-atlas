# LifeAtlas AI

LifeAtlas is a one-page site for reading a Wikipedia article and asking questions about it. Search for a person, open their profile, and ask in the chat at the bottom of the page. Answers are taken from that article.

Live site: [https://junaid-abbasi-dev.github.io/life-atlas/](https://junaid-abbasi-dev.github.io/life-atlas/)

## What you can do

- Search any English Wikipedia page. Suggestions appear after two characters.
- Open a profile with the name, life dates, short description, summary, and photo.
- Read born, died, occupation, and nationality when Wikidata has them.
- See how many times the article was viewed over the last 30 or 90 days.
- Open a section, such as Biography or Work, and read its text.
- Ask a question in the chat. The reply is a span copied from the article.
- Return to a recent search. The last five titles stay in the browser after a refresh.

The LifeAtlas logo on an article returns to the homepage. Each person has a shareable `/article/...` URL. The build copies `index.html` to `404.html` so GitHub Pages can open or refresh those routes.

## How a search becomes a page

The homepage and the article are the same React app. `selectedTitle` in `src/App.jsx` decides which one you see. An empty title is the homepage. Any other title is the article.

Choosing a result calls `setSelectedTitle`. That change starts four Wikipedia requests at the same time:

| Request | Source | What it fills in |
| --- | --- | --- |
| Summary | Wikipedia REST summary | Description, summary, photo, and the Wikidata id |
| Facts | Wikidata, after the summary returns an id | Born, died, occupation, nationality |
| Article text | Wikipedia action API | Plain text used by the chat |
| Pageviews | Wikimedia pageview API | Daily view counts for 90 days |
| Sections | Wikipedia parse API | Top-level section titles |

Each response updates the page as it arrives, so the name can show before the chart. Clicking a section title fetches that section and turns the HTML into plain text before showing it.

## How a question is answered

The chat in `src/components/AskBox.jsx` uses two models. Both download into the browser the first time they are needed, then stay loaded for the rest of the visit. There is no API key.

1. **MiniLM** (`onnx-community/all-MiniLM-L6-v2-ONNX`) turns a sentence into a list of numbers. Similar sentences get similar lists.
2. **DistilBERT** (`Xenova/distilbert-base-uncased-distilled-squad`) reads a question and a paragraph, then copies out a short span as the answer.

When you submit a question:

1. Your message appears in the chat, with "Looking through the article" until the reply is ready.
2. The article is split into sentences. Sentences that share words with the question are ranked, and up to 24 are kept. Common words such as "where" and "she" are skipped.
3. MiniLM scores those candidates against the question and keeps the top few that clear a similarity cutoff.
4. If nothing is close enough, the chat says it could not find that in the article.
5. Otherwise DistilBERT reads that short context and copies out a span. Low-confidence spans are rejected, and accepted answers show the source sentence underneath.

DistilBERT's answer is always a piece of the article text. Closing the chat, or opening another person, drops a reply that is still in progress.

## Run it locally

Node.js 22 is what the deploy uses. Install dependencies, then start the dev server:

```bash
npm install
npm run dev
```

Open the URL Vite prints. The dev server uses the same `/life-atlas/` base path as the live site, so the local address ends in `/life-atlas/`.

Other scripts:

```bash
npm run build    # write the production site into dist/
npm run preview  # serve that dist folder locally
npm run lint
```

## Project layout

```text
src/
  main.jsx                     # mounts App
  App.jsx                      # title, profile data, homepage or article
  App.css                      # layout, including the phone layout
  index.css                    # colors and fonts
  components/
    SearchBar.jsx              # Wikipedia search box
    ProfileHeader.jsx          # article layout and section buttons
    QuickFacts.jsx             # born, died, occupation, nationality
    PageViewsChart.jsx         # 30-day and 90-day chart
    AskBox.jsx                 # chat
  api/
    wikipedia.js               # summary, full text, sections
    wikidata.js                # dates, occupation, nationality
    pageviews.js               # daily view counts
    embeddings.js              # MiniLM loader
    qa.js                      # DistilBERT loader
public/
  favicon.svg
.github/workflows/deploy.yml   # builds and publishes the site
```

`src/App.jsx` owns the profile data and passes it down as props. `SearchBar` only reports the title you picked. `ProfileHeader` lays the article out and fetches a section when you open it. `AskBox` receives the full article text and runs the models.

## Phone layout

Under 640 pixels wide, the name stacks above the life dates, chart dates shorten to a form like "Nov 4", and the search, range, and Ask controls are at least 44 pixels tall. The question bar stays fixed to the bottom of the screen.

## Deploy

Pushes to `main` run `.github/workflows/deploy.yml`. The workflow installs dependencies with `npm ci`, runs `npm run build`, and publishes the `dist` folder to GitHub Pages.

`vite.config.js` sets `base` to `/life-atlas/` with the trailing slash. That prefix is required so the built JavaScript, CSS, and favicon load from the project site instead of the domain root.

## Credits

Article text, photos, and section text come from [English Wikipedia](https://en.wikipedia.org/) and are licensed under [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/). Facts come from [Wikidata](https://www.wikidata.org/). View counts come from the [Wikimedia pageview API](https://wikimedia.org/api/rest_v1/).

The in-browser models are [all-MiniLM-L6-v2](https://huggingface.co/onnx-community/all-MiniLM-L6-v2-ONNX) and [distilbert-base-uncased-distilled-squad](https://huggingface.co/Xenova/distilbert-base-uncased-distilled-squad), loaded with [`@huggingface/transformers`](https://huggingface.co/docs/transformers.js). The chart uses [Recharts](https://recharts.org/).
