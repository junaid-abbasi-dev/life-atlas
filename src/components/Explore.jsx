import { useEffect, useState } from "react"
import { fetchCards } from "../api/wikipedia.js"
import { fetchRecentTopArticles } from "../api/pageviews.js"
import { fetchHumanIds } from "../api/wikidata.js"

const EXPLORE_COUNT = 12

function usableTitle(title) {
  if (!title || title === "Main Page") return false
  if (title.includes(":")) return false
  if (title.startsWith("List of") || title.startsWith("Deaths in")) return false
  return true
}

function loadMostViewedPeople(onProgress) {
  return fetchRecentTopArticles().then((articles) => {
    const candidates = articles.filter((item) => usableTitle(item.title)).slice(0, 80)
    const people = []

    function nextBatch(start) {
      if (people.length >= EXPLORE_COUNT || start >= candidates.length) return Promise.resolve(people)
      const batch = candidates.slice(start, start + 20)
      return fetchCards(batch.map((item) => item.title)).then((cards) => {
        const qids = cards.map((card) => card.qid).filter(Boolean)
        return fetchHumanIds(qids).then((humans) => {
          cards.forEach((card, index) => {
            if (people.length >= EXPLORE_COUNT) return
            if (!humans.has(card.qid) || !card.imageUrl) return
            people.push({
              title: card.title,
              description: card.description,
              imageUrl: card.imageUrl,
              views: batch[index].views,
            })
          })
          if (onProgress) onProgress([...people])
          return nextBatch(start + 20)
        })
      })
    }

    return nextBatch(0)
  })
}

function ExploreSkeleton() {
  return (
    <div className="explore-skeleton" aria-hidden="true">
      <span className="explore-skeleton-photo" />
      <span className="explore-skeleton-caption">
        <span className="explore-skeleton-line is-title" />
        <span className="explore-skeleton-line is-desc" />
        <span className="explore-skeleton-line is-views" />
      </span>
    </div>
  )
}

function Explore({ openArticle }) {
  const [people, setPeople] = useState([])
  const [status, setStatus] = useState("loading")
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let ignore = false
    loadMostViewedPeople((next) => {
      if (!ignore) setPeople(next)
    })
      .then((next) => {
        if (ignore) return
        setPeople(next)
        setStatus(next.length ? "ready" : "empty")
      })
      .catch(() => {
        if (ignore) return
        setPeople([])
        setStatus("error")
      })
    return () => {
      ignore = true
    }
  }, [attempt])

  function retry() {
    setPeople([])
    setStatus("loading")
    setAttempt((value) => value + 1)
  }

  const placeholders = status === "loading" ? Math.max(EXPLORE_COUNT - people.length, 0) : 0

  return (
    <main className="explore-page">
      <header className="explore-header">
        <p className="saved-kicker">Browse</p>
        <div className="explore-heading">
          <h1>Explore</h1>
          {status === "ready" && (
            <p className="explore-count">{people.length} lives</p>
          )}
        </div>
        <p className="saved-lead">The people English Wikipedia readers opened most yesterday.</p>
      </header>

      {status === "loading" && (
        <p className="explore-sr-only" role="status">Loading the most viewed lives</p>
      )}

      {status === "error" && (
        <div className="explore-empty" role="status">
          <p>Wikipedia’s most viewed list could not be loaded.</p>
          <button type="button" className="explore-retry" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      {status === "empty" && (
        <div className="explore-empty" role="status">
          <p>No people showed up in yesterday’s most viewed articles.</p>
        </div>
      )}

      {(status === "loading" || status === "ready") && (
        <div className="explore-people" aria-busy={status === "loading"}>
          {people.map((person, index) => (
            <button
              type="button"
              className="home-card"
              key={person.title}
              onClick={() => openArticle(person.title)}
            >
              <span className="home-card-photo">
                <span className="explore-rank">{index + 1}</span>
                {person.imageUrl && <img src={person.imageUrl} alt="" />}
              </span>
              <span className="home-card-caption">
                <span className="home-card-name">{person.title}</span>
                <span className="home-card-desc">{person.description || " "}</span>
                <span className="explore-views">{person.views.toLocaleString()} views</span>
              </span>
            </button>
          ))}
          {Array.from({ length: placeholders }, (_, index) => (
            <ExploreSkeleton key={`skeleton-${index}`} />
          ))}
        </div>
      )}
    </main>
  )
}

export default Explore
