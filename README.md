# LifeAtlas AI

LifeAtlas is a site for reading a Wikipedia article, asking questions about it, and saving people with notes. Search for a person, open their profile, and ask in the chat at the bottom of the page. Answers are taken from that article. A saved person is stored in a local database, and each note belongs to one person.

Live site: [https://junaid-abbasi-dev.github.io/life-atlas/](https://junaid-abbasi-dev.github.io/life-atlas/)

## What you can do

- Search any English Wikipedia page. Suggestions appear after two characters.
- Open a profile with the name, life dates, short description, summary, and photo.
- Read born, birth place, died, occupation, and nationality when Wikidata has them.
- See how many times the article was viewed over the last 30 or 90 days.
- Open a section, such as Biography or Work, and read its text.
- Ask a question in the chat. The reply is written from that article.
- Return to a recent search. The last five titles stay in the browser after a refresh.
- Save the open article. The Saved page lists those people.
- Rename or remove a saved person, and add, edit, or delete that person's notes.

A sidebar links to Home, Explore, Saved, Account, and About. Home is the search page. Saved people live on `#/saved`. Account is only for sign-in and account settings.

The LifeAtlas logo on an article returns to the homepage. Each person has a shareable `#/article/...` URL. Routes use the hash (`#/explore`, `#/saved`, `#/account`, `#/about`) so GitHub Pages serves `index.html` with HTTP 200 on open and refresh. `404.html` redirects an old path such as `/article/...` to the matching hash URL.

## How a search becomes a page

The homepage, the article, Saved, and Account are routes in the same React app. The article title comes from the hash URL, `#/article/:title`. An empty match is the homepage.

Choosing a result navigates to that article. The new title starts these Wikipedia requests at the same time:

| Request | Source | What it fills in |
| --- | --- | --- |
| Summary | Wikipedia REST summary | Description, summary, photo, and the Wikidata id |
| Facts | Wikidata, after the summary returns an id | Born, birth place, died, occupation, nationality |
| Article text | Wikipedia action API | Plain text used by the chat |
| Pageviews | Wikimedia pageview API | Daily view counts for 90 days |
| Sections | Wikipedia parse API | Top-level section titles |

Each response updates the page as it arrives, so the name can show before the chart. Clicking a section title fetches that section and turns the HTML into plain text before showing it.

## How a question is answered

The chat in `src/components/AskBox.jsx` sends the question to Flask with `POST /api/ask`. The address is `VITE_API_URL` when that variable is set, and `http://127.0.0.1:5555` otherwise. The route lives in `backend/app.py`. It asks Gemini (`gemini-3.5-flash-lite`) to answer about the named person, using the article text first, plus the born, birth place, died, occupation, and nationality lines already on the page. If the article does not cover the question, the model may use well-known facts about that person and should say when it goes beyond the article.

A full Wikipedia extract is long enough that this request hangs, so the browser sends the opening of the article plus paragraphs that share words with the question, capped at about 2,800 characters. Questions are limited to 1,000 characters and are sent as plain text. The browser stops waiting after 30 seconds and shows an error with Try again. Flask also caps the passage and stops waiting after 28 seconds, which takes effect after the Render service is redeployed.

`GEMINI_API_KEY` is read from `.env` when Flask starts. The name does not begin with `VITE_`, so the key stays on the server and is not copied into the browser bundle. `.env` is gitignored. The GitHub Pages build only receives the public Flask address, through the `VITE_API_URL` secret on the build.

Closing the chat, or opening another person, drops a reply that is still in progress.

## Saved people and notes

Flask in `backend/app.py` stores two related tables in SQLite. A `Person` has an id and a title. A `Note` has an id, a body, and a `person_id` that points at one person. The database file is `backend/instance/lifeatlas.db`. `create_all()` creates the tables when the app starts.

The Save button on an article sends `POST /people` with that article's title. The Saved page then:

- lists people with `GET /people`
- opens a person's article from the name link
- renames a person with `PATCH /people/<id>`
- removes a person with `DELETE /people/<id>`, which also deletes that person's notes
- lists notes with `GET /people/<id>/notes`
- adds a note with `POST /people/<id>/notes`
- edits a note with `PATCH /notes/<id>`
- deletes a note with `DELETE /notes/<id>`

Saving the same article again inserts another person row. Removing a person removes the notes that belong to that id, so a later save does not inherit them.

## Run it locally

Node.js 22 is what the deploy uses. Install dependencies, then start the dev server:

```bash
npm install
npm run dev
```

Open the URL Vite prints. The dev server uses the same `/life-atlas/` base path as the live site, so the local address ends in `/life-atlas/`.

Save, notes, and rename need Flask in a second terminal, from the project root:

```bash
python3 -m flask --app backend/app run --debug --port 5555
```

Install the packages in `requirements.txt` first if that command cannot import them. The React app calls `http://127.0.0.1:5555` unless `VITE_API_URL` is set. Asking a question needs Flask running, with `GEMINI_API_KEY` in `.env`. Flask loads that file on startup.

Accounts use `JWT_SECRET` in `.env`. Local signup mail uses `MAIL_SERVER`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, and `MAIL_FROM`. The live Render free service cannot use those Gmail ports, so live mail uses `RESEND_API_KEY` and `MAIL_FROM`. `FRONTEND_URL` is the site address used in password-reset links. If mail is not configured, Flask writes the message to `backend/instance/outbox.log` instead of sending it.

Other scripts:

```bash
npm run build    # write the production site into dist/
npm run preview  # serve that dist folder locally
npm run lint
```

## Project layout

```text
backend/
  app.py                       # Flask models, accounts, notes, and /api/ask
  instance/lifeatlas.db        # local SQLite database
src/
  main.jsx                     # mounts App
  App.jsx                      # routes, profile data, save button
  App.css                      # layout, including the phone layout
  index.css                    # colors and fonts
  components/
    SearchBar.jsx              # Wikipedia search box
    ProfileHeader.jsx          # article layout and section buttons
    QuickFacts.jsx             # born, died, occupation, nationality
    PageViewsChart.jsx         # 30-day and 90-day chart
    AskBox.jsx                 # chat; posts to Flask /api/ask
    Account.jsx                # sign up, sign in, and the session token
    AccountPage.jsx            # the Account page: sign-in and settings
    Saved.jsx                  # the Saved page: saved people and notes
  api/
    wikipedia.js               # summary, full text, sections
    wikidata.js                # dates, birth place, occupation, nationality
    pageviews.js               # daily view counts
public/
  favicon.svg
.github/workflows/deploy.yml   # builds and publishes the site
```

`src/App.jsx` owns the profile data and passes it down as props. `SearchBar` only reports the title you picked. `ProfileHeader` lays the article out and fetches a section when you open it. `AskBox` receives the article text and the facts, then posts them to Flask `/api/ask`. `Account.jsx` and `Saved.jsx` talk to Flask for sign-in and for saved people.

## Phone layout

Under 640 pixels wide, the name stacks above the life dates, chart dates shorten to a form like "Nov 4", and the search, range, and Ask controls are at least 44 pixels tall. The question bar stays fixed to the bottom of the screen.

## Deploy

Pushes to `main` run `.github/workflows/deploy.yml`. The workflow installs dependencies with `npm ci`, runs `npm run build`, and publishes the `dist` folder to GitHub Pages. That build is the React site only. Questions, accounts, and notes are handled by the Flask app hosted on Render. The build receives that public address as `VITE_API_URL`. The Gemini key stays on Render, not in the website. Redeploy that Flask service after backend changes. On Render, the start command should be `gunicorn --bind 0.0.0.0:$PORT backend.app:app`, and the health check path should be `/health`. `GEMINI_API_KEY`, `JWT_SECRET`, `DATABASE_URL`, `FRONTEND_URL`, `MAIL_FROM`, and `RESEND_API_KEY` must be set in the service environment.

`vite.config.js` sets `base` to `/life-atlas/` with the trailing slash. That prefix is required so the built JavaScript, CSS, and favicon load from the project site instead of the domain root.

## Credits

Article text, photos, and section text come from [English Wikipedia](https://en.wikipedia.org/) and are licensed under [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/). Facts come from [Wikidata](https://www.wikidata.org/). View counts come from the [Wikimedia pageview API](https://wikimedia.org/api/rest_v1/).

Questions are answered by [Gemini](https://ai.google.dev/gemini-api/docs) through Flask `POST /api/ask`. The chart uses [Recharts](https://recharts.org/). Accounts, saved people, and notes use Flask, Flask-CORS, and Flask-SQLAlchemy.
