import { useState, useEffect, useRef } from "react";

const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:5555"

function AskBox({ article, born = "", died = "", occupations = [], nationalities = [], birthPlace = "" }) {
    const [question, setQuestion] = useState("");
    const [messages, setMessages] = useState([])
    const [loading, setLoading] = useState(false)
    const requestId = useRef(0)
    const windowRef = useRef(null)

    useEffect(() => {
        const node = windowRef.current
        if (node) node.scrollTop = node.scrollHeight
    }, [messages, loading])

    useEffect(() => {
        return () => {
            requestId.current += 1
        }
    }, [article])

    function handleSubmit(event) {
        event.preventDefault()
        const asked = question.trim()
        if (!asked || loading || !article) return

        const id = ++requestId.current
        setLoading(true)
        setMessages((current) => [
            ...current,
            { from: "you", text: asked },
        ])
        setQuestion("")

        function reply(text) {
            if (requestId.current !== id) return
            setLoading(false)
            setMessages((current) => [
                ...current,
                { from: "atlas", text },
            ])
        }

        const facts = [
            born && `Born: ${born}`,
            birthPlace && `Birth place: ${birthPlace}`,
            died && `Died: ${died}`,
            occupations.length > 0 && `Occupation: ${occupations.join(", ")}`,
            nationalities.length > 0 && `Nationality: ${nationalities.join(", ")}`,
        ].filter(Boolean).join("\n")

        const articleForAnswer = facts + "\n\n" + article

        fetch(`${apiUrl}/api/ask`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question: asked, article: articleForAnswer }),
        })
            .then((response) => response.json())
            .then((data) => reply(data.answer))
            .catch(() => reply("Something went wrong. Try asking again."))
    }

    return (
        <div className="ask-dock">
            {(messages.length > 0 || loading) && (
            <div className="answer-window" ref={windowRef}>
                <button type="button" className="chat-close" onClick={() => {
                    requestId.current += 1
                    setLoading(false)
                    setMessages([])
                }}>
                Close
                </button>
                {messages.map((message, index) => (
                <div
                    key={index}
                    className={message.from === "you" ? "chat-you" : "chat-atlas"}
                >
                    <p className="chat-text">{message.text}</p>
                </div>
                ))}
                {loading && (
                <p className="chat-atlas chat-loading" role="status">
                    Looking through the article
                    <span className="chat-dots" aria-hidden="true">
                        <span></span>
                        <span></span>
                        <span></span>
                    </span>
                </p>
                )}
            </div>
            )}
            <form action="" onSubmit={handleSubmit} className="ask-bar">
                <label htmlFor="ask-question" className="ask-label">Your question</label>
                <input
                    id="ask-question"
                    className="ask-input"
                    type="text"
                    placeholder="Ask about this article"
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                />
                <button type="submit" className="ask-button" disabled={loading}>
                    {loading ? "…" : "Ask"}
                </button>
            </form>
        </div>
    )
}
export default AskBox;
