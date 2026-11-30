import { useState, useEffect } from 'react'
import './App.css'
import SearchBar from './components/SearchBar'
import ProfileHeader from './components/ProfileHeader'
import { fetchSummary, fetchArticle } from './api/wikipedia.js'

function App() {

  const [selectedTitle, setSelectedTitle] = useState("")
  const [description, setDescription] = useState("")
  const [summary, setSummary] = useState("")
  const [imageUrl, setImageUrl] = useState("")
  const [fullText, setFullText] = useState("")

  useEffect(() => {
    if (!selectedTitle) {
      setDescription("")
      setSummary("")
      setImageUrl("")
      setFullText("")
      return
    }

    fetchSummary(selectedTitle).then((profile) => {
      setDescription(profile.description)
      setSummary(profile.summary)
      setImageUrl(profile.imageUrl)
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
        />
      )}
    </>
  )
}

export default App
