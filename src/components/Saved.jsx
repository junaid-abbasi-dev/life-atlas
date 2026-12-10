import { useEffect, useState } from "react";
import { Link } from "react-router-dom"
import { fetchSummary } from "../api/wikipedia.js"

function PersonNotes({ personId }) {
    const [notes, setNotes] = useState([])
    const [editingId, setEditingId] = useState(null)

    useEffect(() => {
        fetch(`http://127.0.0.1:5555/people/${personId}/notes`)
            .then((response) => response.json())
            .then((data) => setNotes(data))
    }, [personId])

    function addNote(event) {
        event.preventDefault()
        const text = event.target.elements.note.value.trim()
        if (!text) return
        fetch(`http://127.0.0.1:5555/people/${personId}/notes`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ body: text }),
        })
            .then((response) => response.json())
            .then((note) => {
                setNotes((current) => [...current, note])
                event.target.reset()
            })
    }

    function removeNote(id) {
        fetch(`http://127.0.0.1:5555/notes/${id}`, { method: "DELETE" })
            .then(() => {
                setNotes((current) => current.filter((note) => note.id !== id))
            })
    }

    function saveNote(id, event) {
        event.preventDefault()
        const text = event.target.elements.body.value.trim()
        if (!text) return
        fetch(`http://127.0.0.1:5555/notes/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ body: text }),
        })
            .then((response) => response.json())
            .then((updated) => {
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

    useEffect(() => {
        fetch("http://127.0.0.1:5555/people")
            .then((response) => response.json())
            .then((data) => setPeople(data))
    }, [])

    function removePerson(id) {
        fetch(`http://127.0.0.1:5555/people/${id}`, { method: "DELETE" })
            .then(() => {
                setPeople((current) => current.filter((person) => person.id !== id))
            })
    }

    function savePerson(id, event, imageUrl) {
        event.preventDefault()
        const text = event.target.elements.title.value.trim()
        if (!text) return
        fetch(`http://127.0.0.1:5555/people/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                title: text,
                ...(imageUrl ? { image_url: imageUrl } : {}),
            }),
        })
            .then((response) => response.json())
            .then((updated) => {
                setPeople((current) => current.map((person) => (
                    person.id === id ? updated : person
                )))
            })
    }

    return (
        <main className="saved-page">
            <header className="saved-header">
                <p className="saved-kicker">Library</p>
                <h1>Your Saved</h1>
                <p className="saved-lead">Access your favorite personalities and explore them anytime.</p>
            </header>
            {people.length === 0 ? (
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
