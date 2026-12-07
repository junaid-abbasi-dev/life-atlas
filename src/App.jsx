import { useState, useEffect, useRef } from 'react'
import './App.css'
import SearchBar from './components/SearchBar'
import ProfileHeader from './components/ProfileHeader'
import { fetchSummary, fetchArticle, fetchSection } from './api/wikipedia.js'
import fetchFacts from './api/wikidata.js'
import fetchPageviews from './api/pageviews.js'
import { Routes, Route, useNavigate, useMatch } from 'react-router-dom'

const emptyFacts = { born: "", died: "", occupations: [], nationalities: [] }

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
        <button type="button" className="home-button" onClick={goHome}>
          Life<span>Atlas</span>
        </button>
          <SearchBar onSelect={openArticle} />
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
            />
          )}
      </main>
    }/>
  </Routes>
  )
}

export default App
