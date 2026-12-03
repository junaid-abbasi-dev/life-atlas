import { useState, useEffect } from 'react'
import './App.css'
import SearchBar from './components/SearchBar'
import ProfileHeader from './components/ProfileHeader'
import { fetchSummary, fetchArticle, fetchSection } from './api/wikipedia.js'
import fetchFacts from './api/wikidata.js'
import fetchPageviews from './api/pageviews.js'


function App() {

  const [selectedTitle, setSelectedTitle] = useState("")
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
      return
    }

    fetchSummary(selectedTitle).then((profile) => {
      setDescription(profile.description)
      setSummary(profile.summary)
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
    <>
      {!selectedTitle ? (
        <main className="home">
          <div className="home-card">
            <h1>LifeAtlas AI</h1>
            <p>Find a person and ask about their life.</p>
            <SearchBar onSelect={setSelectedTitle} />
            {recent.length > 0 && (
            <ul className="suggestions">
              {recent.map((title) => (
                <li key={title}>
                  <button
                    type="button"
                    className="suggestion"
                    onClick={() => setSelectedTitle(title)}
                  >
                    {title}
                  </button>
                </li>
              ))}
            </ul>
          )}
          </div>
        </main>
        ) : (
        <>
          <main className='article'>
          <button type="button" className="home-button" onClick={() => setSelectedTitle("")}>
            Life<span>Atlas</span>
          </button>
            <SearchBar onSelect={setSelectedTitle} />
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
          </main>
        </>
      )}
    </>
  )
}

export default App
