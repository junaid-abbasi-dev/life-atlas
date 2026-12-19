import { useEffect, useState } from "react"
import { fetchCards } from "../api/wikipedia.js"
import { fetchRecentTopArticles } from "../api/pageviews.js"
import { fetchHumanIds } from "../api/wikidata.js"

function usableTitle(title) {
  if (!title || title === "Main Page") return false
  if (title.includes(":")) return false
  if (title.startsWith("List of") || title.startsWith("Deaths in")) return false
  return true
}

function loadMostViewedPeople() {
  return fetchRecentTopArticles().then((articles) => {
    const candidates = articles.filter((item) => usableTitle(item.title)).slice(0, 80)
    const people = []

    function nextBatch(start) {
      if (people.length >= 12 || start >= candidates.length) return Promise.resolve(people)
      const batch = candidates.slice(start, start + 20)
      return fetchCards(batch.map((item) => item.title)).then((cards) => {
        const qids = cards.map((card) => card.qid).filter(Boolean)
        return fetchHumanIds(qids).then((humans) => {
          cards.forEach((card, index) => {
            if (people.length >= 12) return
            if (!humans.has(card.qid) || !card.imageUrl) return
            people.push({
              title: card.title,
              description: card.description,
              imageUrl: card.imageUrl,
              views: batch[index].views,
            })
          })
          return nextBatch(start + 20)
        })
      })
    }

    return nextBatch(0)
  })
}

function Explore({ openArticle }) {
  const [people, setPeople] = useState([])
  const [status, setStatus] = useState("loading")

  useEffect(() => {
    let ignore = false
    loadMostViewedPeople()
      .then((next) => {
        if (ignore) return
        setPeople(next)
        setStatus(next.length ? "ready" : "empty")
      })
      .catch(() => {
        if (!ignore) setStatus("error")
      })
    return () => {
      ignore = true
    }
  }, [])

  return (
    <main className="explore-page">
      <p className="saved-kicker">Browse</p>
      <h1>Explore</h1>
      <p className="saved-lead">The people English Wikipedia readers opened most yesterday.</p>
      {status === "loading" && <p className="explore-status">Loading the most viewed lives…</p>}
      {status === "error" && <p className="explore-status">Wikipedia’s most viewed list could not be loaded. Try again in a moment.</p>}
      {status === "empty" && <p className="explore-status">No people showed up in yesterday’s most viewed articles.</p>}
      <div className="explore-people">
        {people.map((person) => (
          <button
            type="button"
            className="home-card"
            key={person.title}
            onClick={() => openArticle(person.title)}
          >
            <span className="home-card-photo">
              {person.imageUrl && <img src={person.imageUrl} alt="" />}
            </span>
            <span className="home-card-caption">
              <span className="home-card-name">{person.title}</span>
              <span className="home-card-desc">{person.description || " "}</span>
              <span className="explore-views">{person.views.toLocaleString()} views</span>
            </span>
          </button>
        ))}
      </div>
    </main>
  )
}

export default Explore
