import { useEffect, useState } from "react";
import { Link } from "react-router-dom"
import { fetchSummary } from "../api/wikipedia.js"
import PersonNotes from "./PersonNotes"
import { authHeaders, clearSession, readSession } from "../session"

const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:5555"

function PersonCard({ person, onRemove, onSave }) {
    const [profile, setProfile] = useState(undefined)
    const [notesOpen, setNotesOpen] = useState(false)
    const [renameOpen, setRenameOpen] = useState(false)
    const [noteCount, setNoteCount] = useState(person.note_count || 0)

    useEffect(() => {
        let ignore = false
        fetchSummary(person.title)
            .then((data) => {
                if (ignore) return
                setProfile((current) => ({
                    description: data.description || current?.description || "",
                    summary: data.summary || current?.summary || "",
                    imageUrl: data.imageUrl || current?.imageUrl || "",
                    qid: data.qid || current?.qid || "",
                }))
            })
            .catch(() => {
                if (!ignore) setProfile((current) => current ?? null)
            })
        return () => {
            ignore = true
        }
    }, [person.title])

    const initial = person.title.trim().charAt(0).toUpperCase() || "?"

    return (
        <article className="saved-card">
            <button
                type="button"
                className="saved-close"
                aria-label={`Remove ${person.title}`}
                onClick={() => onRemove(person.id)}
            >
                ×
            </button>
            <div className="saved-photo-wrap">
                {(profile?.imageUrl || person.image_url) ? (
                    <img className="saved-photo" src={profile?.imageUrl || person.image_url} alt="" />
                ) : (
                    <span className="saved-monogram" aria-hidden="true">{profile === undefined ? "" : initial}</span>
                )}
            </div>
            <div className="saved-card-body">
                <Link className="saved-name" to={`/article/${encodeURIComponent(person.title)}`}>
                    {person.title}
                </Link>
                {profile?.description && (
                    <p className="saved-description">{profile.description}</p>
                )}
                <p className="saved-note-count">
                    {noteCount === 1 ? "1 note" : `${noteCount} notes`}
                </p>
                <div className="saved-card-actions">
                    <Link className="saved-open" to={`/article/${encodeURIComponent(person.title)}`}>
                        Open
                    </Link>
                    <button type="button" className="saved-text-button" onClick={() => setNotesOpen((open) => !open)}>
                        {notesOpen ? "Hide notes" : "Notes"}
                    </button>
                    <button type="button" className="saved-text-button" onClick={() => setRenameOpen((open) => !open)}>
                        {renameOpen ? "Cancel rename" : "Rename"}
                    </button>
                </div>
                {renameOpen && (
                    <div className="saved-field">
                        <span className="saved-field-label">Rename</span>
                        <form className="saved-inline-form" onSubmit={(event) => onSave(person.id, event, profile?.imageUrl || person.image_url)}>
                            <input
                                name="title"
                                defaultValue={person.title}
                                key={person.title}
                                aria-label={`Rename ${person.title}`}
                            />
                            <button type="submit">Save</button>
                        </form>
                    </div>
                )}
                {notesOpen && <PersonNotes personId={person.id} onCount={setNoteCount} />}
            </div>
        </article>
    )
}

function Saved() {
    const [people, setPeople] = useState([])
    const [query, setQuery] = useState("")
    const [signedIn, setSignedIn] = useState(() => Boolean(readSession().token))

    useEffect(() => {
        if (!signedIn) return
        fetch(`${apiUrl}/people`, { headers: authHeaders() })
            .then((response) => {
                if (response.status === 401) {
                    clearSession()
                    setSignedIn(false)
                    setPeople([])
                    return []
                }
                return response.ok ? response.json() : []
            })
            .then((data) => setPeople(Array.isArray(data) ? data : []))
    }, [signedIn])

    function removePerson(id) {
        fetch(`${apiUrl}/people/${id}`, { method: "DELETE", headers: authHeaders() })
            .then(() => {
                setPeople((current) => current.filter((person) => person.id !== id))
            })
    }

    function savePerson(id, event, imageUrl) {
        event.preventDefault()
        const text = event.target.elements.title.value.trim()
        if (!text) return
        fetch(`${apiUrl}/people/${id}`, {
            method: "PATCH",
            headers: authHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({
                title: text,
                ...(imageUrl ? { image_url: imageUrl } : {}),
            }),
        })
            .then((response) => response.ok ? response.json() : null)
            .then((updated) => {
                if (!updated) return
                setPeople((current) => current.map((person) => (
                    person.id === id ? updated : person
                )))
            })
    }

    const visible = people.filter((person) => {
        const label = person.title.replaceAll("_", " ").toLowerCase()
        return label.includes(query.trim().toLowerCase())
    })

    return (
        <main className="saved-page">
            <header className="saved-header">
                <p className="saved-kicker">Library</p>
                <h1>Saved</h1>
                <p className="saved-lead">
                    {signedIn
                        ? "Open a person, read your notes, or continue studying that life."
                        : "Sign in to see the people and notes saved to your account."}
                </p>
            </header>
            {!signedIn ? (
                <p className="saved-signin">
                    <Link className="account-primary" to="/account">Sign in</Link>
                </p>
            ) : people.length === 0 ? (
                <div className="saved-empty">
                    <p>Your knowledge library starts here.</p>
                </div>
            ) : (
                <>
                    <div className="saved-toolbar">
                        <p className="saved-count">
                            {people.length === 1 ? "1 person" : `${people.length} people`}
                        </p>
                        <label className="saved-search">
                            <span className="explore-sr-only">Search saved people</span>
                            <input
                                type="search"
                                value={query}
                                placeholder="Search saved people"
                                onChange={(event) => setQuery(event.target.value)}
                            />
                        </label>
                    </div>
                    {visible.length === 0 ? (
                        <div className="saved-empty">
                            <p>No saved person matches that search.</p>
                        </div>
                    ) : (
                        <ul className="saved-grid">
                            {visible.map((person) => (
                                <li key={person.id}>
                                    <PersonCard
                                        person={person}
                                        onRemove={removePerson}
                                        onSave={savePerson}
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            )}
        </main>
    )
}

export default Saved;
