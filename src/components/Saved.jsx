import { useEffect, useState } from "react";
import { Link } from "react-router-dom"
import { fetchSummary } from "../api/wikipedia.js"
import { authHeaders, clearSession, readSession } from "../session"

const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:5555"

function PersonNotes({ personId }) {
    const [notes, setNotes] = useState([])
    const [editingId, setEditingId] = useState(null)

    useEffect(() => {
        fetch(`${apiUrl}/people/${personId}/notes`, { headers: authHeaders() })
            .then((response) => response.ok ? response.json() : [])
            .then((data) => setNotes(Array.isArray(data) ? data : []))
    }, [personId])

    function addNote(event) {
        event.preventDefault()
        const text = event.target.elements.note.value.trim()
        if (!text) return
        fetch(`${apiUrl}/people/${personId}/notes`, {
            method: "POST",
            headers: authHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({ body: text }),
        })
            .then((response) => response.ok ? response.json() : null)
            .then((note) => {
                if (!note) return
                setNotes((current) => [...current, note])
                event.target.reset()
            })
    }

    function removeNote(id) {
        fetch(`${apiUrl}/notes/${id}`, { method: "DELETE", headers: authHeaders() })
            .then(() => {
                setNotes((current) => current.filter((note) => note.id !== id))
            })
    }

    function saveNote(id, event) {
        event.preventDefault()
        const text = event.target.elements.body.value.trim()
        if (!text) return
        fetch(`${apiUrl}/notes/${id}`, {
            method: "PATCH",
            headers: authHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({ body: text }),
        })
            .then((response) => response.ok ? response.json() : null)
            .then((updated) => {
                if (!updated) return
                setNotes((current) => current.map((note) => (
                    note.id === id ? updated : note
                )))
                setEditingId(null)
            })
    }

    return (
        <section className="saved-notes">
            <h2>Notes</h2>
            {notes.length === 0 ? (
                <p className="saved-notes-empty">No notes yet.</p>
            ) : (
                <ul className="saved-note-list">
                    {notes.map((note) => (
                        <li key={note.id} className="saved-note">
                            {editingId === note.id ? (
                                <form className="saved-inline-form" onSubmit={(event) => saveNote(note.id, event)}>
                                    <input name="body" defaultValue={note.body} aria-label="Edit note" />
                                    <button type="submit">Save</button>
                                </form>
                            ) : (
                                <p className="saved-note-text">{note.body}</p>
                            )}
                            <div className="saved-note-actions">
                                {editingId !== note.id && (
                                    <button type="button" className="saved-text-button saved-edit" onClick={() => setEditingId(note.id)}>
                                        Edit
                                    </button>
                                )}
                                <button type="button" className="saved-text-button saved-delete" onClick={() => removeNote(note.id)}>
                                    Delete
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            <form className="saved-inline-form" onSubmit={addNote}>
                <input name="note" placeholder="Write a note" aria-label="New note" />
                <button type="submit">Add note</button>
            </form>
        </section>
    )
}

function PersonCard({ person, onRemove, onSave }) {
    const [profile, setProfile] = useState(undefined)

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
                <PersonNotes personId={person.id} />
            </div>
        </article>
    )
}

function Saved() {
    const [people, setPeople] = useState([])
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

    return (
        <main className="saved-page">
            <header className="saved-header">
                <p className="saved-kicker">Library</p>
                <h1>Saved</h1>
                <p className="saved-lead">
                    {signedIn
                        ? "Open, rename, or remove the people saved to this account."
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
                    <p className="saved-count">
                        {people.length === 1 ? "1 person" : `${people.length} people`}
                    </p>
                    <ul className="saved-grid">
                        {people.map((person) => (
                            <li key={person.id}>
                                <PersonCard
                                    person={person}
                                    onRemove={removePerson}
                                    onSave={savePerson}
                                />
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </main>
    )
}

export default Saved;
