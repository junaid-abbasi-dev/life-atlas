import { useState, useEffect, useRef } from 'react'
import './App.css'
import SearchBar from './components/SearchBar'
import ProfileHeader from './components/ProfileHeader'
import { fetchSummary, fetchArticle, fetchSection } from './api/wikipedia.js'
import fetchFacts from './api/wikidata.js'
import fetchPageviews from './api/pageviews.js'
import { Routes, Route, NavLink, useNavigate, useMatch } from 'react-router-dom'

import Saved from "./components/Saved"

const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:5555"

const emptyFacts = { born: "", died: "", occupations: [], nationalities: [], birthPlace: "" }

function readRecent() {
  return JSON.parse(localStorage.getItem("lifeatlas.recent") || "[]")
}

function writeRecent(title) {
  const next = [title, ...readRecent().filter((item) => item !== title)].slice(0, 5)
  localStorage.setItem("lifeatlas.recent", JSON.stringify(next))
  return next
}

function App() {
  const navigate = useNavigate()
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
  const requestTitle = useRef("")

  const loading = Boolean(selectedTitle) && readyTitle !== selectedTitle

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
    navigate("/article/" + encodeURIComponent(title))
  }

  function goHome() {
    navigate("/")
  }

  function savePerson() {
    if (!selectedTitle || savedTitle === selectedTitle) return
    const title = selectedTitle
    fetch(`${apiUrl}/people`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, image_url: imageUrl }),
    }).then((response) => {
      if (response.ok) setSavedTitle(title)
    })
  }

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

  return (
    <div className="app-shell">
      <nav className="side-nav">
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/explore">Explore</NavLink>
        <NavLink to="/saved">Saved</NavLink>
        <NavLink to="/about">About</NavLink>
      </nav>

      <Routes>
        <Route path='/' element={
          <main className="home">
          <div className="home-panel">
            <p className="home-kicker">Wikipedia, then ask</p>
            <h1>LifeAtlas AI</h1>
            <p className="home-lead">Find a person and ask about their life.</p>
            <SearchBar onSelect={openArticle} />
            {recent.length > 0 && (
            <div className="recent-block">
              <p className="recent-label">Recent searches</p>
              <ul className="suggestions recent-suggestions">
                {recent.map((title) => (
                  <li key={title}>
                    <button
                      type="button"
                      className="suggestion"
                      onClick={() => openArticle(title)}
                    >
                      {title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          </div>
        </main>
        }/>

      <Route path='/article/:title' element={
        <main className='article'>
          <div className="article-top">
            <button type="button" className="home-button" onClick={goHome}>
              Life<span>Atlas</span>
            </button>
            <button
              type="button"
              className="save-article"
              onClick={savePerson}
              disabled={!selectedTitle || savedTitle === selectedTitle}
            >
              {savedTitle === selectedTitle ? "Saved" : "Save"}
            </button>
          </div>
            <div className="article-search">
              <SearchBar onSelect={openArticle} />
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
                factsReady={factsReady}
                pageviews={pageviews}
                sections={sections}
                birthPlace={facts.birthPlace}
              />
            )}
        </main>
        }/>
        <Route path="/explore" element={<main><h1>Explore</h1></main>} />
        <Route path="/saved" element={<Saved />} />
        <Route path="/about" element={<main><h1>About</h1></main>} /> 
      </Routes>
    </div>
  )
}

export default App
