import { useState, useEffect, useRef } from 'react'

function searchUrl(text) {
    return "https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=" +
        encodeURIComponent(text) +
        "&gsrlimit=8&gsrnamespace=0&prop=pageimages|description&piprop=thumbnail&pithumbsize=80&pilimit=8&format=json&origin=*"
}

function pagesFrom(data) {
    if (!data.query || !data.query.pages) return []
    const pages = Object.values(data.query.pages)
    pages.sort((a, b) => a.index - b.index)
    return pages
}

function SearchBar({ onSelect, listId = "search-suggestions" }) {
    const [query, setQuery] = useState("")
    const [results, setResults] = useState([])
    const [resultsQuery, setResultsQuery] = useState("")
    const [searched, setSearched] = useState(false)
    const [pending, setPending] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const submitSeq = useRef(0)

    const trimmed = query.trim()
    const active = trimmed.length >= 2

    useEffect(() => {
        if (!active) return

        let ignore = false

        const timer = setTimeout(() => {
            setPending(true)
            fetch(searchUrl(trimmed))
                .then((response) => {
                    if (!response.ok) throw new Error('Network was not ok')
                    return response.json()
                })
                .then((data) => {
                    if (ignore) return
                    setResults(pagesFrom(data))
                    setResultsQuery(trimmed)
                    setSearched(true)
                    setPending(false)
                })
                .catch(() => {
                    if (ignore) return
                    setResults([])
                    setResultsQuery(trimmed)
                    setSearched(true)
                    setPending(false)
                })
        }, 180)

        return () => {
            ignore = true
            clearTimeout(timer)
        }
    }, [active, trimmed])

    const visibleResults = active ? results : []
    const showEmpty = trimmed.length > 0 && searched && resultsQuery === trimmed && !pending && !submitting && visibleResults.length === 0

    function choose(title) {
        submitSeq.current += 1
        onSelect(title)
        setQuery("")
        setResults([])
        setResultsQuery("")
        setSearched(false)
        setPending(false)
        setSubmitting(false)
    }

    function handleSubmit(event) {
        event.preventDefault()
        if (!trimmed || submitting) return
        if (resultsQuery === trimmed && results.length > 0) {
            choose(results[0].title)
            return
        }

        const text = trimmed
        const seq = ++submitSeq.current
        setSubmitting(true)
        fetch(searchUrl(text))
            .then((response) => {
                if (!response.ok) throw new Error('Network was not ok')
                return response.json()
            })
            .then((data) => {
                if (submitSeq.current !== seq) return
                const pages = pagesFrom(data)
                if (pages.length > 0) {
                    choose(pages[0].title)
                    return
                }
                setResults([])
                setResultsQuery(text)
                setSearched(true)
                setPending(false)
                setSubmitting(false)
            })
            .catch(() => {
                if (submitSeq.current !== seq) return
                setResults([])
                setResultsQuery(text)
                setSearched(true)
                setPending(false)
                setSubmitting(false)
            })
    }

    return (
        <>
            <form className="search-form" onSubmit={handleSubmit}>
                <label className="search-field">
                    <span className="search-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24">
                            <circle cx="11" cy="11" r="6.5" />
                            <path d="M16.2 16.2 21 21" />
                        </svg>
                    </span>
                    <input
                        className="prompt"
                        type="text"
                        placeholder="Search a person"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        aria-autocomplete="list"
                        aria-controls={listId}
                    />
                    <button type="submit" className="search-button" disabled={!trimmed || submitting}>
                        {submitting ? "Searching" : "Search"}
                    </button>
                </label>
            </form>

            {visibleResults.length > 0 && (
            <ul className="suggestions" id={listId}>
                {visibleResults.map((result) => (
                    <li key={result.pageid}>
                        <button
                            className="suggestion"
                            type="button"
                            onClick={() => choose(result.title)}
                        >
                            {result.thumbnail?.source && (
                                <img src={result.thumbnail.source} alt="" />
                            )}
                            <span className="suggestion-copy">
                                <span className="suggestion-title">{result.title}</span>
                                <span className="suggestion-desc">{result.description || "Wikipedia article"}</span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
            )}

            {showEmpty && (
                <p className="search-empty" role="status">
                    No Wikipedia pages matched “{trimmed}”.
                </p>
            )}
        </>
    )
}
export default SearchBar;
