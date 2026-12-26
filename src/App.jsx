import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import './App.css'
import SearchBar from './components/SearchBar'
import ProfileHeader from './components/ProfileHeader'
import PageViewsChart from './components/PageViewsChart'
import { fetchSummary, fetchArticle, fetchSection, fetchBornToday, fetchEventToday } from './api/wikipedia.js'
import fetchFacts, { fetchHumanIds } from './api/wikidata.js'
import fetchPageviews from './api/pageviews.js'
import { Routes, Route, NavLink, useNavigate, useMatch, useLocation } from 'react-router-dom'

import Saved from "./components/Saved"
import AccountPage from "./components/AccountPage"
import Account from "./components/Account"
import { authHeaders, clearSession, readSession } from "./session"
import ResetPassword from "./components/ResetPassword"
import Explore from "./components/Explore.jsx"
import About from "./components/About.jsx"
import Footer from "./components/Footer.jsx"
import { LogoMark } from "./components/Logo.jsx"

const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:5555"

const emptyFacts = { born: "", died: "", occupations: [], nationalities: [], birthPlace: "" }

function sameTitle(left, right) {
  return String(left || "").replaceAll("_", " ").trim().toLowerCase()
    === String(right || "").replaceAll("_", " ").trim().toLowerCase()
}

function readRecent() {
  return JSON.parse(localStorage.getItem("lifeatlas.recent") || "[]")
}

function writeRecent(title) {
  const next = [title, ...readRecent().filter((item) => item !== title)].slice(0, 5)
  localStorage.setItem("lifeatlas.recent", JSON.stringify(next))
  return next
}

const starters = ["Marie Curie", "Ada Lovelace", "Nelson Mandela", "Frida Kahlo"]

function homeCandidates(recent) {
  return [...recent, ...starters.filter((title) => !recent.includes(title))]
}

function Home({ recent, openArticle }) {
  const session = readSession()
  const displayName = session.username || session.email
  const [people, setPeople] = useState([])
  const [bornToday, setBornToday] = useState([])
  const [bornStatus, setBornStatus] = useState("loading")
  const [eventToday, setEventToday] = useState(null)
  const [eventStatus, setEventStatus] = useState("loading")
  const continueTitle = recent[0]
  const todayLabel = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric" })
  const titles = people.length
    ? homeCandidates(recent).filter((title) => pictureFor(title)?.isPerson).slice(0, 4)
    : starters

  useEffect(() => {
    const wanted = homeCandidates(recent)
    let ignore = false
    Promise.all(
      wanted.map((title) =>
        fetchSummary(title)
          .then((profile) => ({
            title,
            description: profile.description || "",
            imageUrl: profile.imageUrl || "",
            qid: profile.qid || "",
          }))
          .catch(() => ({ title, description: "", imageUrl: "", qid: "" }))
      )
    ).then((cards) => {
      return fetchHumanIds(cards.map((card) => card.qid).filter(Boolean)).then((humans) => {
        if (ignore) return
        setPeople(cards.map((card) => ({ ...card, isPerson: humans.has(card.qid) })))
      })
    }).catch(() => {
      if (!ignore) {
        setPeople(wanted.map((title) => ({
          title,
          description: "",
          imageUrl: "",
          qid: "",
          isPerson: starters.includes(title),
        })))
      }
    })
    return () => {
      ignore = true
    }
  }, [recent])

  useEffect(() => {
    let ignore = false
    fetchBornToday()
      .then((next) => {
        if (ignore) return
        setBornToday(next)
        setBornStatus(next.length ? "ready" : "empty")
      })
      .catch(() => {
        if (!ignore) setBornStatus("error")
      })
    fetchEventToday()
      .then((next) => {
        if (ignore) return
        setEventToday(next)
        setEventStatus(next ? "ready" : "empty")
      })
      .catch(() => {
        if (!ignore) setEventStatus("error")
      })
    return () => {
      ignore = true
    }
  }, [])

  function pictureFor(title) {
    return people.find((person) => person.title === title)
  }

  const continuePerson = continueTitle ? pictureFor(continueTitle) : null
  const openTitles = titles.length ? titles : starters

  return (
    <main className="home">
      <div className="home-panel">
        <header className="home-hero">
          <p className="home-kicker">{displayName ? `Welcome back, ${displayName}` : "LifeAtlas"}</p>
          <h1>Find a person and ask about their life.</h1>
          <p className="home-lead">
            Search Wikipedia, read the article, and ask questions while you study.
          </p>
          <div className="home-search">
            <SearchBar onSelect={openArticle} recent={recent} />
          </div>
        </header>

        {continueTitle && (
          <section className="continue-row">
            <div className="home-section-head">
              <p className="rail-label">Continue</p>
            </div>
            <button type="button" className="continue-card" onClick={() => openArticle(continueTitle)}>
              {continuePerson?.imageUrl && <img src={continuePerson.imageUrl} alt="" />}
              <span className="continue-card-copy">
                <span className="continue-card-name">{continueTitle.replaceAll("_", " ")}</span>
                <span className="continue-card-desc">{continuePerson?.description || "Open this life again"}</span>
              </span>
            </button>
          </section>
        )}

        <section className="home-open">
          <div className="home-section-head">
            <p className="rail-label">Open a life</p>
          </div>
          <div className="home-people">
            {openTitles.map((title) => {
              const person = pictureFor(title)
              return (
                <button
                  type="button"
                  className="home-card"
                  key={title}
                  onClick={() => openArticle(title)}
                >
                  <span className="home-card-photo">
                    {person?.imageUrl && <img src={person.imageUrl} alt="" />}
                  </span>
                  <span className="home-card-caption">
                    <span className="home-card-name">{title.replaceAll("_", " ")}</span>
                    <span className="home-card-desc">{person?.description || " "}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="home-today">
          <div className="home-section-head">
            <p className="rail-label">Happened today</p>
            <p className="home-section-meta">{todayLabel}</p>
          </div>
          {eventStatus === "loading" && (
            <div className="home-event-skeleton" role="status" aria-label="Loading today’s event" />
          )}
          {eventStatus === "error" && (
            <p className="rail-empty">Today’s event could not be loaded. Try again in a moment.</p>
          )}
          {eventStatus === "empty" && (
            <p className="rail-empty">No event showed up for today.</p>
          )}
          {eventStatus === "ready" && eventToday && (
            <button type="button" className="today-event" onClick={() => openArticle(eventToday.title)}>
              {eventToday.imageUrl && <img src={eventToday.imageUrl} alt="" />}
              <span className="today-event-copy">
                {eventToday.year && <span className="today-event-year">{eventToday.year}</span>}
                <span className="today-event-text">{eventToday.text}</span>
                <span className="today-event-title">{eventToday.title}</span>
              </span>
            </button>
          )}

          <div className="home-section-head home-today-follow">
            <p className="rail-label">Born today</p>
            <p className="home-section-meta">{todayLabel}</p>
          </div>
          {bornStatus === "loading" && (
            <div className="home-born" role="status" aria-label="Loading today’s birthdays">
              {Array.from({ length: 6 }, (_, index) => (
                <span className="home-born-skeleton" key={index} />
              ))}
            </div>
          )}
          {bornStatus === "error" && (
            <p className="rail-empty">Today’s birthdays could not be loaded. Try again in a moment.</p>
          )}
          {bornStatus === "empty" && (
            <p className="rail-empty">No birthday profiles showed up for today.</p>
          )}
          {bornStatus === "ready" && (
            <div className="home-born">
              {bornToday.map((person) => (
                <button
                  type="button"
                  className="home-born-card"
                  key={person.title}
                  onClick={() => openArticle(person.title)}
                >
                  {person.imageUrl && <img src={person.imageUrl} alt="" />}
                  <span className="home-born-name">{person.title}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}

function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const match = useMatch("/article/:title")
  const selectedTitle = match ? decodeURIComponent(match.params.title) : ""

  const [description, setDescription] = useState("")
  const [summary, setSummary] = useState("")
  const [imageUrl, setImageUrl] = useState("")
  const [fullText, setFullText] = useState("")
  const [facts, setFacts] = useState(emptyFacts)
  const [factsReady, setFactsReady] = useState(false)
  const [pageviews, setPageViews] = useState([])
  const [sections, setSections] = useState([])
  const [readyTitle, setReadyTitle] = useState("")
  const [recent, setRecent] = useState(readRecent)
  const [savedTitle, setSavedTitle] = useState("")
  const [savedPersonId, setSavedPersonId] = useState(null)
  const [saveError, setSaveError] = useState("")
  const [navOpen, setNavOpen] = useState(false)
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme === "dark" ? "dark" : "light")
  const [authOpen, setAuthOpen] = useState(false)
  const [accountTick, setAccountTick] = useState(0)
  const requestTitle = useRef("")
  const saveAfterAuth = useRef(false)

  const loading = Boolean(selectedTitle) && readyTitle !== selectedTitle
  const signedIn = Boolean(readSession().token) && accountTick >= 0

  useEffect(() => {
    if (!selectedTitle) return

    let ignore = false
    requestTitle.current = selectedTitle
    const title = selectedTitle

    fetchSummary(title).then((profile) => {
      if (ignore || requestTitle.current !== title) return
      setDescription(profile.description)
      setSummary(profile.summary)
      setImageUrl(profile.imageUrl)
      setReadyTitle(title)

      if (!profile.qid) {
        setFacts(emptyFacts)
        setFactsReady(true)
        return
      }
      return fetchFacts(profile.qid).then((nextFacts) => {
        if (ignore || requestTitle.current !== title) return
        setFacts(nextFacts)
        setFactsReady(true)
      })
    }).catch(() => {
      if (ignore || requestTitle.current !== title) return
      setReadyTitle(title)
      setFactsReady(true)
    })

    fetchArticle(title).then((article) => {
      if (!ignore && requestTitle.current === title) setFullText(article)
    })
    fetchPageviews(title).then((points) => {
      if (!ignore && requestTitle.current === title) setPageViews(points)
    })
    fetchSection(title).then((nextSections) => {
      if (!ignore && requestTitle.current === title) setSections(nextSections)
    })

    return () => {
      ignore = true
    }
  }, [selectedTitle])

  function openArticle(title) {
    setRecent(writeRecent(title))
    setDescription("")
    setSummary("")
    setImageUrl("")
    setFullText("")
    setFacts(emptyFacts)
    setFactsReady(false)
    setPageViews([])
    setSections([])
    setReadyTitle("")
    setSaveError("")
    navigate("/article/" + encodeURIComponent(title))
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark"
    document.documentElement.dataset.theme = next
    localStorage.setItem("lifeatlas.theme", next)
    setTheme(next)
  }

  function askToSignIn() {
    saveAfterAuth.current = true
    setAuthOpen(true)
  }

  function savePerson() {
    if (!selectedTitle) return
    if (!readSession().token) {
      askToSignIn()
      return
    }
    if (savedTitle === selectedTitle) {
      unsavePerson()
      return
    }
    const title = selectedTitle
    setSaveError("")
    fetch(`${apiUrl}/people`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ title, image_url: imageUrl }),
    }).then(async (response) => {
      const data = await response.json().catch(() => ({}))
      if (response.ok) {
        setSavedTitle(title)
        setSavedPersonId(data.id || null)
        return
      }
      if (response.status === 401) {
        clearSession()
        setAccountTick((tick) => tick + 1)
        askToSignIn()
        return
      }
      setSaveError("This person could not be saved. Try again.")
    }).catch(() => {
      setSaveError("This person could not be saved. Try again.")
    })
  }

  function unsavePerson() {
    if (!savedPersonId) return
    const id = savedPersonId
    setSaveError("")
    fetch(`${apiUrl}/people/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    }).then((response) => {
      if (response.ok || response.status === 404) {
        setSavedTitle("")
        setSavedPersonId(null)
        return
      }
      if (response.status === 401) {
        clearSession()
        setAccountTick((tick) => tick + 1)
        askToSignIn()
        return
      }
      setSaveError("This person could not be removed. Try again.")
    }).catch(() => {
      setSaveError("This person could not be removed. Try again.")
    })
  }

  function handleAuth(nextEmail) {
    setAccountTick((tick) => tick + 1)
    if (!nextEmail) return
    setAuthOpen(false)
    if (saveAfterAuth.current) {
      saveAfterAuth.current = false
      savePerson()
    }
  }

  function closeAuth() {
    saveAfterAuth.current = false
    setAuthOpen(false)
  }

  useEffect(() => {
    let ignore = false
    if (!readSession().token) {
      Promise.resolve().then(() => {
        if (ignore) return
        setSavedTitle("")
        setSavedPersonId(null)
      })
      return () => {
        ignore = true
      }
    }
    fetch(`${apiUrl}/people`, { headers: authHeaders() })
      .then((response) => {
        if (ignore) return []
        if (response.status === 401) {
          clearSession()
          setAccountTick((tick) => tick + 1)
          setSavedTitle("")
          setSavedPersonId(null)
          return []
        }
        return response.ok ? response.json() : []
      })
      .then((rows) => {
        if (ignore || !selectedTitle) return
        const match = (Array.isArray(rows) ? rows : []).find((person) => sameTitle(person.title, selectedTitle))
        setSavedTitle(match ? selectedTitle : "")
        setSavedPersonId(match ? match.id : null)
      })
      .catch(() => {})
    return () => {
      ignore = true
    }
  }, [accountTick, selectedTitle])

  // Direct loads / refresh of /article/... still get remembered.
  useEffect(() => {
    if (!selectedTitle) return
    const next = writeRecent(selectedTitle)
    const timer = setTimeout(() => {
      setRecent((current) => {
        const same =
          next.length === current.length &&
          next.every((title, index) => title === current[index])
        return same ? current : next
      })
    }, 0)
    return () => clearTimeout(timer)
  }, [selectedTitle])

  useEffect(() => {
    if (!authOpen) return
    function onKey(event) {
      if (event.key === "Escape") closeAuth()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [authOpen])

  return (
    <div className="app-shell">
      <header className="theme-bar">
        <button
          type="button"
          className={navOpen ? "nav-toggle header-nav-toggle is-open" : "nav-toggle header-nav-toggle"}
          aria-expanded={navOpen}
          aria-controls="site-menu"
          aria-label={navOpen ? "Close menu" : "Open menu"}
          onClick={() => setNavOpen((open) => !open)}
        >
          <span className="sandwich" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </button>
        <NavLink className="theme-brand" to="/" end>
          <LogoMark />
          <span className="theme-brand-name">LifeAtlas</span>
        </NavLink>
        <div className="header-search">
          <SearchBar onSelect={openArticle} listId="header-search-suggestions" recent={recent} />
        </div>
        <div className="header-actions">
          <NavLink
            to="/account"
            className={({ isActive }) => (isActive ? "account-toggle is-active" : "account-toggle")}
            aria-label={signedIn ? "Account, signed in" : "Account"}
            onClick={() => setNavOpen(false)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="8" r="3.25" />
              <path d="M5.4 19.1c.75-3.15 3.3-4.9 6.6-4.9s5.85 1.75 6.6 4.9" />
            </svg>
          </NavLink>
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-pressed={theme === "dark"}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            <span className="theme-icon" key={theme} aria-hidden="true">
              {theme === "dark" ? (
                <svg viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24">
                  <path d="M21 14.5A8.5 8.5 0 1 1 9.5 3a7 7 0 0 0 11.5 11.5z" />
                </svg>
              )}
            </span>
          </button>
        </div>
      </header>
      <div className="app-body">
      <nav className={navOpen ? "side-nav is-open" : "side-nav"}>
        <button
          type="button"
          className={navOpen ? "nav-toggle is-open" : "nav-toggle"}
          aria-expanded={navOpen}
          aria-controls="site-menu"
          aria-label={navOpen ? "Close menu" : "Open menu"}
          onClick={() => setNavOpen((open) => !open)}
        >
          <span className="sandwich" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </button>
        <NavLink className="nav-brand" to="/" end onClick={() => setNavOpen(false)}>
          <LogoMark />
          LifeAtlas
        </NavLink>
        {navOpen && (
          <div id="site-menu" className="side-nav-links">
            <NavLink to="/" end onClick={() => setNavOpen(false)}>Home</NavLink>
            <NavLink to="/explore" onClick={() => setNavOpen(false)}>Explore</NavLink>
            <NavLink to="/saved" onClick={() => setNavOpen(false)}>Saved</NavLink>
            <NavLink to="/account" onClick={() => setNavOpen(false)}>Account</NavLink>
            <NavLink to="/about" onClick={() => setNavOpen(false)}>About</NavLink>
          </div>
        )}
      </nav>

      <div className="page-stage" key={location.pathname}>
      <Routes>
        <Route path='/' element={<Home recent={recent} openArticle={openArticle} />} />

      <Route path='/article/:title' element={
        <main className='article'>
          <div className="article-layout">
            <div className="article-main">
              {saveError && (
                <div className="article-top">
                  <p className="save-error" role="alert">{saveError}</p>
                </div>
              )}
              <div className="article-search">
                <SearchBar onSelect={openArticle} recent={recent} />
              </div>
              {loading ? (
                <div className="article-loading" role='status' aria-label='Loading this article'/>
              ) : (
                <ProfileHeader
                  key={selectedTitle}
                  title={selectedTitle}
                  description={description}
                  summary={summary}
                  imageUrl={imageUrl}
                  fullText={fullText}
                  born={facts.born}
                  died={facts.died}
                  occupations={facts.occupations}
                  nationalities={facts.nationalities}
                  birthPlace={facts.birthPlace}
                  factsReady={factsReady}
                  sections={sections}
                  personId={savedPersonId}
                  signedIn={signedIn}
                  saved={savedTitle === selectedTitle}
                  onSave={savePerson}
                  onNeedSignIn={askToSignIn}
                />
              )}
              {!loading && (
                <aside className="article-rail">
                  <section className="rail-card">
                    <PageViewsChart points={pageviews} />
                  </section>
                </aside>
              )}
            </div>
          </div>
        </main>
        }/>
        <Route path='/explore' element={<Explore openArticle={openArticle} />} />
        <Route path="/account" element={<AccountPage onSession={handleAuth} />} />
        <Route path="/reset" element={<ResetPassword />} />
        <Route path="/saved" element={<Saved />} />
        <Route path="/about" element={<About />} /> 
      </Routes>
      </div>
      </div>
      <Footer />
      {authOpen && createPortal(
        <div className="auth-overlay" onClick={closeAuth}>
          <div
            className="auth-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="auth-dialog-head">
              <h2 id="auth-dialog-title">Save this life</h2>
              <button type="button" className="auth-dialog-close" onClick={closeAuth} aria-label="Close">
                Close
              </button>
            </div>
            <p className="auth-dialog-lead">Sign in or create an account to save this article.</p>
            <Account onSession={handleAuth} />
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

export default App
