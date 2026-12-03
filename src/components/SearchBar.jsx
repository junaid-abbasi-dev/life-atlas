import { useState, useEffect } from 'react'

function SearchBar({ onSelect }) {
    const [query, setQuery] = useState("")
    const [results, setResults] = useState([])

    // URL
    const searchUrl = "https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=" +
    encodeURIComponent(query) +
    "&gsrlimit=8&gsrnamespace=0&prop=pageimages|description&piprop=thumbnail&pithumbsize=80&pilimit=8&format=json&origin=*"

    useEffect(() => {
        if (query.trim().length < 2) {
            setResults([])
            return
        }

        let ignore = false

        fetch(searchUrl)
            .then((response) => {
                if (!response.ok) throw new Error('Network was not ok')
                return response.json()
            })
            .then((data) => {
                if (ignore) return
                if (!data.query || !data.query.pages) {
                    setResults([])
                    return
                }
                const pages = Object.values(data.query.pages)
                pages.sort((a, b) => a.index - b.index)
                setResults(pages)
            })
        return () => {
            ignore = true
        }
    }, [query])

    return (
        <>
            <form
            onSubmit={(event) => event.preventDefault()}
            >
                <input
                className='prompt'
                type="text" 
                placeholder="e.g Marie Curie" 
                value={query} 
                onChange={(event) => setQuery(event.target.value)} />
            </form>

            {results.length > 0 && (
            <ul className='suggestions'>
                {results.map((result) => (
                    <li key={result.pageid}>
                        <button
                        className='suggestion'
                        type='button' 
                        onClick={() => {
                            onSelect(result.title)
                            setQuery("")
                        }}>
                            {result.title}
                        </button>
                    </li>
                ))}
            </ul>
            )}
        </>
    )
}
export default SearchBar;