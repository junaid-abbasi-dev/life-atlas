import { useState, useEffect, useRef } from 'react'
import { fetchSummary } from '../api/wikipedia.js'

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

const SEARCH_HINTS = [
    "Ada Lovelace",
    "Marie Curie",
    "Try Frida Kahlo",
    "Nelson Mandela",
    "Albert Einstein",
    "Leonardo da Vinci",
]

function SearchBar({ onSelect, listId = "search-suggestions", recent = [] }) {
    const [query, setQuery] = useState("")
    const [results, setResults] = useState([])
    const [resultsQuery, setResultsQuery] = useState("")
    const [searched, setSearched] = useState(false)
    const [pending, setPending] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [focused, setFocused] = useState(false)
    const [recentPeople, setRecentPeople] = useState([])
    const [hintIndex, setHintIndex] = useState(0)
    const [hintText, setHintText] = useState("")
    const hintIndexRef = useRef(0)
    const submitSeq = useRef(0)

    const trimmed = query.trim()
    const active = trimmed.length >= 2
    const recentTitles = recent.filter((title, index) => {
        const label = title.replaceAll("_", " ")
        return recent.findIndex((item) => item.replaceAll("_", " ") === label) === index
    })
    const recentKey = recentTitles.join("|")
    const showRecent = focused && !trimmed && recentTitles.length > 0

    useEffect(() => {
        if (query || focused) return

        let cancelled = false
        let timer = 0
        let index = hintIndexRef.current
        let typed = 0
        let phase = "type"
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

        function schedule(next, delay) {
            timer = window.setTimeout(next, delay)
        }

        function showNext() {
            if (cancelled) return
            index = (index + 1) % SEARCH_HINTS.length
            typed = 0
            phase = "type"
            hintIndexRef.current = index
            setHintIndex(index)
            setHintText("")
            schedule(step, 280)
        }

        function step() {
            if (cancelled) return
            const full = SEARCH_HINTS[index]

            if (reduceMotion) {
                setHintText(full)
                schedule(showNext, 5000)
                return
            }

            if (phase === "type") {
                typed += 1
                setHintText(full.slice(0, typed))
                if (typed >= full.length) {
                    phase = "hold"
                    const typedFor = full.length * 58
                    const deletedFor = full.length * 32
                    schedule(step, Math.max(900, 5000 - typedFor - deletedFor - 280))
                    return
                }
                schedule(step, 58)
                return
            }

            if (phase === "hold") {
                phase = "delete"
                schedule(step, 32)
                return
            }

            typed -= 1
            setHintText(full.slice(0, Math.max(0, typed)))
            if (typed <= 0) {
                showNext()
                return
            }
            schedule(step, 32)
        }

        schedule(() => {
            setHintText("")
            step()
        }, 180)

        return () => {
            cancelled = true
            window.clearTimeout(timer)
        }
    }, [query, focused])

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

    useEffect(() => {
        if (!showRecent) return

        let ignore = false
        Promise.all(
            recentTitles.map((title) =>
                fetchSummary(title)
                    .then((profile) => ({
                        title,
                        description: profile.description || "Recent search",
                        imageUrl: profile.imageUrl || "",
                    }))
                    .catch(() => ({
                        title,
                        description: "Recent search",
                        imageUrl: "",
                    }))
            )
        ).then((people) => {
            if (!ignore) setRecentPeople(people)
        })

        return () => {
            ignore = true
        }
    }, [showRecent, recentKey])

    const visibleResults = active ? results : []
    const showEmpty = trimmed.length > 0 && searched && resultsQuery === trimmed && !pending && !submitting && visibleResults.length === 0
    const recentItems = recentTitles.map((title) => {
        const person = recentPeople.find((item) => item.title === title)
        return {
            title,
            description: person?.description || "Recent search",
            imageUrl: person?.imageUrl || "",
        }
    })

    function choose(title) {
        submitSeq.current += 1
        onSelect(title)
        setQuery("")
        setResults([])
        setResultsQuery("")
        setSearched(false)
        setPending(false)
        setSubmitting(false)
        setFocused(false)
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

    function handleBlur() {
        window.setTimeout(() => {
            const wrap = document.activeElement && document.activeElement.closest(".search-wrap")
            if (!wrap) setFocused(false)
        }, 120)
    }

    useEffect(() => {
        if (!focused) return

        function handlePointerDown(event) {
            if (!event.target.closest(".search-wrap")) setFocused(false)
        }

        document.addEventListener("pointerdown", handlePointerDown)
        return () => document.removeEventListener("pointerdown", handlePointerDown)
    }, [focused])

    return (
        <div className="search-wrap">
            <form className="search-form" onSubmit={handleSubmit}>
                <label className="search-field" onMouseDown={() => setFocused(true)}>
                    <span className="search-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24">
                            <circle cx="11" cy="11" r="6.5" />
                            <path d="M16.2 16.2 21 21" />
                        </svg>
                    </span>
                    <span className="prompt-wrap">
                        {!query && (
                            <span className="search-hint" aria-hidden="true">
                                {focused ? SEARCH_HINTS[hintIndex] : hintText}
                                {!focused && <span className="search-caret" />}
                            </span>
                        )}
                        <input
                            className="prompt"
                            type="text"
                            placeholder=""
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            onMouseDown={() => setFocused(true)}
                            onFocus={() => setFocused(true)}
                            onBlur={handleBlur}
                            aria-label="Search"
                            aria-autocomplete="list"
                            aria-controls={listId}
                        />
                    </span>
                    <button type="submit" className="search-button" disabled={!trimmed || submitting}>
                        {submitting ? "Searching" : "Search"}
                    </button>
                </label>
            </form>

            {showRecent && (
            <ul className="suggestions" id={listId}>
                <li className="suggestions-label">Recent searches</li>
                {recentItems.map((person) => (
                    <li key={person.title}>
                        <button
                            className="suggestion"
                            type="button"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => choose(person.title)}
                        >
                            {person.imageUrl && (
                                <img src={person.imageUrl} alt="" />
                            )}
                            <span className="suggestion-copy">
                                <span className="suggestion-title">{person.title.replaceAll("_", " ")}</span>
                                <span className="suggestion-desc">{person.description}</span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
            )}

            {visibleResults.length > 0 && (
            <ul className="suggestions" id={listId}>
                {visibleResults.map((result) => (
                    <li key={result.pageid}>
                        <button
                            className="suggestion"
                            type="button"
                            onMouseDown={(event) => event.preventDefault()}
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
        </div>
    )
}
export default SearchBar;
