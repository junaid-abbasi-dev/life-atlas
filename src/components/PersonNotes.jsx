import { useEffect, useRef, useState } from "react"
import { authHeaders } from "../session"

const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:5555"

function PersonNotes({ personId, onCount, heading = "Notes" }) {
    const [notes, setNotes] = useState([])
    const [editingId, setEditingId] = useState(null)
    const onCountRef = useRef(onCount)

    useEffect(() => {
        onCountRef.current = onCount
    }, [onCount])

    useEffect(() => {
        fetch(`${apiUrl}/people/${personId}/notes`, { headers: authHeaders() })
            .then((response) => response.ok ? response.json() : [])
            .then((data) => {
                const next = Array.isArray(data) ? data : []
                setNotes(next)
                if (onCountRef.current) onCountRef.current(next.length)
            })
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
                setNotes((current) => {
                    const next = [...current, note]
                    if (onCountRef.current) onCountRef.current(next.length)
                    return next
                })
                event.target.reset()
            })
    }

    function removeNote(id) {
        fetch(`${apiUrl}/notes/${id}`, { method: "DELETE", headers: authHeaders() })
            .then(() => {
                setNotes((current) => {
                    const next = current.filter((note) => note.id !== id)
                    if (onCountRef.current) onCountRef.current(next.length)
                    return next
                })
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
            {heading && <h2>{heading}</h2>}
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

export default PersonNotes
