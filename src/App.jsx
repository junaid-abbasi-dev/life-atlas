import { useState, useEffect } from 'react'
import './App.css'
import SearchBar from './components/SearchBar'
import ProfileHeader from './components/ProfileHeader'
import { fetchSummary, fetchArticle, fetchSection } from './api/wikipedia.js'
import fetchFacts from './api/wikidata.js'
import fetchPageviews from './api/pageviews.js'
import { Routes, Route, useNavigate, useMatch } from 'react-router-dom'

function App() {

  const navigate = useNavigate()

  const match = useMatch("/article/:title")
  const selectedTitle = match ? match.params.title : ""

  const [description, setDescription] = useState("")
  const [summary, setSummary] = useState("")
  const [imageUrl, setImageUrl] = useState("")
  const [fullText, setFullText] = useState("")
  const [qid, setQid] = useState("")
  const [facts, setFacts] = useState({ born: "", died: "", occupations: [], nationalities: [] })
  // for page views
  const [pageviews, setPageViews] = useState([])
  // for different sections
  const [sections, setSections] = useState([])

  const [recent, setRecent] = useState(() => {
    return JSON.parse(localStorage.getItem("lifeatlas.recent") || "[]")
  })
  const [loading, setLoading] = useState(false)
  
  useEffect(() => {
    if (!selectedTitle) {
      setDescription("")
      setSummary("")
      setImageUrl("")
      setFullText("")
      setQid("")
      setFacts({ born: "", died: "", occupations: [], nationalities: [] })
      setPageViews([])
      setSections([])
      setLoading(true)
      return
    }

    fetchSummary(selectedTitle).then((profile) => {
      setDescription(profile.description)
      setSummary(profile.summary)
      setLoading(false)
      setImageUrl(profile.imageUrl)
      setQid(profile.qid)

      if (!profile.qid) {
        setFacts({ born: "", died: "", occupations: [], nationalities: [] })
        return
      }
      return fetchFacts(profile.qid)
    }).then((facts) => {
      if (!facts) return
      setFacts(facts)
    })
    fetchArticle(selectedTitle).then((article) => {
      setFullText(article)
    })
    fetchPageviews(selectedTitle).then((points) => {
      setPageViews(points)
    })
    fetchSection(selectedTitle).then((sections) => {
      setSections(sections)
    })
  }, [selectedTitle])

  useEffect(() => {
    if (!selectedTitle) return
  
    const saved = JSON.parse(localStorage.getItem("lifeatlas.recent") || "[]")
    const next = [selectedTitle, ...saved.filter((title) => title !== selectedTitle)].slice(0, 5)
    localStorage.setItem("lifeatlas.recent", JSON.stringify(next))
    setRecent(next)
  }, [selectedTitle])

  return (
    <Routes>
      <Route path='/' element={
        <main className="home">
        <div className="home-card">
          <h1>LifeAtlas AI</h1>
          <p>Find a person and ask about their life.</p>
          <SearchBar onSelect={(title) => navigate("/article/" + encodeURIComponent(title))} />
          {recent.length > 0 && (
          <ul className="suggestions">
            {recent.map((title) => (
              <li key={title}>
                <button
                  type="button"
                  className="suggestion"
                  onClick={() => navigate("/article/" + encodeURIComponent(title))}
                >
                  {title}
                </button>
              </li>
            ))}
          </ul>
        )}
        </div>
      </main>
      }/>

    <Route path='/article/:title' element={
      <main className='article'>
        <button type="button" className="home-button" onClick={() => navigate("/")}>
          Life<span>Atlas</span>
        </button>
          <SearchBar onSelect={(title) => navigate("/article/" + encodeURIComponent(title))} />
            {loading ? (
              <div className="article-loading"  role='status' aria-label='Loading this article'/>
            ) : (
              <ProfileHeader
              title={selectedTitle}
              description={description}
              summary={summary}
              imageUrl={imageUrl}
              fullText={fullText}
              born={facts.born}
              died={facts.died}
              occupations={facts.occupations}
              nationalities={facts.nationalities}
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
