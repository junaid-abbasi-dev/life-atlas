import { useState, useEffect } from 'react'

function SearchBar() {
    const [query, setQuery] = useState("")
    const API_KEY = 'https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=SEARCH&gsrlimit=8&gsrnamespace=0&prop=pageimages|description&piprop=thumbnail&pithumbsize=80&pilimit=8&format=json&origin=*'
    useEffect(() => {
        if (query.trim().length < 2) {
            return
        }

        fetch(API_KEY)
            .then((response) => {
                if (!response.ok) throw new Error('Network was not ok')
                return response.json()
            })
            .then((data) => {
                console.log(data)
            })
    }, [query])
    return (
        <>
            <form>
                <input 
                type="text" 
                placeholder="Search for a personaliy" 
                value={query} 
                onChange={(event) => setQuery(event.target.value)} />
            </form>
        </>
    )
}
export default SearchBar;