import { useState, useEffect } from 'react'
import './App.css'
import SearchBar from './components/SearchBar'
import ProfileHeader from './components/ProfileHeader'
import { fetchSummary, fetchArticle } from './api/wikipedia.js'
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
  
  useEffect(() => {
    if (!selectedTitle) {
      setDescription("")
      setSummary("")
      setImageUrl("")
      setFullText("")
      setQid("")
      setFacts({ born: "", died: "", occupations: [], nationalities: [] })
      setPageViews([])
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
  }, [selectedTitle])
  return (
    <>
      <main>
        <h1>LifeAtlas AI</h1>
        <p>Find a person and ask about their life.</p>
      </main>     
      <SearchBar onSelect={setSelectedTitle}/>
      {selectedTitle && (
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
        />
      )}
    </>
  )
}

export default App
