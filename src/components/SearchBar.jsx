import { useState, useEffect } from 'react'

function SearchBar({ onSelect }) {
    const [query, setQuery] = useState("")
    const [results, setResults] = useState([])
    const [searched, setSearched] = useState(false)
    const [pending, setPending] = useState(false)

    const trimmed = query.trim()
    const active = trimmed.length >= 2

    useEffect(() => {
        if (!active) return

        let ignore = false

        const searchUrl = "https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=" +
            encodeURIComponent(trimmed) +
            "&gsrlimit=8&gsrnamespace=0&prop=pageimages|description&piprop=thumbnail&pithumbsize=80&pilimit=8&format=json&origin=*"

        const timer = setTimeout(() => {
            setPending(true)
            fetch(searchUrl)
                .then((response) => {
                    if (!response.ok) throw new Error('Network was not ok')
                    return response.json()
                })
                .then((data) => {
                    if (ignore) return
                    if (!data.query || !data.query.pages) {
                        setResults([])
                        setSearched(true)
                        setPending(false)
                        return
                    }
                    const pages = Object.values(data.query.pages)
                    pages.sort((a, b) => a.index - b.index)
                    setResults(pages)
                    setSearched(true)
                    setPending(false)
                })
                .catch(() => {
                    if (ignore) return
                    setResults([])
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
    const showEmpty = active && searched && !pending && visibleResults.length === 0

    function choose(title) {
        onSelect(title)
        setQuery("")
        setResults([])
        setSearched(false)
        setPending(false)
    }

    function handleSubmit(event) {
        event.preventDefault()
        if (visibleResults.length > 0) {
            choose(visibleResults[0].title)
        }
    }

    return (
        <>
            <form className="search-form" onSubmit={handleSubmit}>
                <input
                    className="prompt"
                    type="text"
                    placeholder="e.g Marie Curie"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    aria-autocomplete="list"
                    aria-controls="search-suggestions"
                />
                <button type="submit" className="search-button" disabled={visibleResults.length === 0}>
                    Search
                </button>
            </form>

            {visibleResults.length > 0 && (
            <ul className="suggestions" id="search-suggestions">
                {visibleResults.map((result) => (
                    <li key={result.pageid}>
                        <button
                            className="suggestion"
                            type="button"
                            onClick={() => choose(result.title)}
                        >
                            {result.title}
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
