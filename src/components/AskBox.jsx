import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { contextForQuestion } from "../articleExcerpt.js";
import { loadChat, saveChat } from "../chatStore.js";
import { authHeaders } from "../session.js";

const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:5555"
const QUESTION_LIMIT = 1000
const ASK_TIMEOUT_MS = 30000

function plainQuestion(value) {
    const withoutTags = String(value || "").replace(/<\/?[a-z][^>]*>/gi, "")
    return [...withoutTags].filter((char) => char.charCodeAt(0) >= 32).join("").trim()
}

function errorText(error) {
    if (error?.name === "AbortError") return "The answer took too long. Try again."
    if (error instanceof TypeError) return "The answer service could not be reached. Try again."
    if (typeof error?.message === "string" && error.message.trim()) {
        return error.message.trim().slice(0, 240)
    }
    return "Something went wrong. Try again."
}

function AskBox({ article, title = "", personId = null, born = "", died = "", occupations = [], nationalities = [], birthPlace = "" }) {
    const personName = title.replaceAll("_", " ")
    const [open, setOpen] = useState(false)
    const [question, setQuestion] = useState("");
    const [messages, setMessages] = useState([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const requestId = useRef(0)
    const lastQuestion = useRef("")
    const abortRef = useRef(null)
    const windowRef = useRef(null)
    const inputRef = useRef(null)
    const messagesRef = useRef([])

    const starters = [
        `What is ${personName} known for?`,
        `When was ${personName} born?`,
        `What work is ${personName} remembered for?`,
    ]

    useEffect(() => {
        const node = windowRef.current
        if (node) node.scrollTop = node.scrollHeight
    }, [messages, loading, open, error])

    useEffect(() => {
        if (open && inputRef.current) inputRef.current.focus()
    }, [open])

    useEffect(() => {
        let ignore = false
        loadChat({ title, personId, headers: authHeaders() }).then((rows) => {
            if (ignore) return
            messagesRef.current = rows
            setMessages(rows)
        })
        return () => {
            ignore = true
        }
    }, [title, personId])

    useEffect(() => {
        if (!open) return

        const root = document.documentElement
        function syncViewport() {
            const viewport = window.visualViewport
            if (!viewport) return
            root.style.setProperty("--vv-height", `${viewport.height}px`)
            root.style.setProperty("--vv-offset", `${viewport.offsetTop}px`)
        }

        syncViewport()
        document.documentElement.classList.add("chat-open")
        document.body.classList.add("chat-open")
        if (window.matchMedia("(max-width: 640px)").matches) {
            document.querySelector(".hero")?.scrollIntoView({ block: "start" })
        }
        window.visualViewport?.addEventListener("resize", syncViewport)
        window.visualViewport?.addEventListener("scroll", syncViewport)

        return () => {
            document.documentElement.classList.remove("chat-open")
            document.body.classList.remove("chat-open")
            window.visualViewport?.removeEventListener("resize", syncViewport)
            window.visualViewport?.removeEventListener("scroll", syncViewport)
            root.style.removeProperty("--vv-height")
            root.style.removeProperty("--vv-offset")
        }
    }, [open])

    useEffect(() => {
        return () => {
            requestId.current += 1
            abortRef.current?.abort()
        }
    }, [])

    function remember(next) {
        messagesRef.current = next
        setMessages(next)
        saveChat({ title, personId, headers: authHeaders(), messages: next })
    }

    function closeChat() {
        requestId.current += 1
        abortRef.current?.abort()
        setLoading(false)
        setOpen(false)
    }

    function runAsk(rawQuestion) {
        const asked = plainQuestion(rawQuestion)
        if (!asked) {
            setError("Type a question in plain text.")
            return
        }
        if (asked.length > QUESTION_LIMIT) {
            setError(`Questions are limited to ${QUESTION_LIMIT.toLocaleString()} characters.`)
            return
        }
        if (!article) {
            setError("The article is still loading. Try again in a moment.")
            return
        }

        abortRef.current?.abort()
        const controller = new AbortController()
        abortRef.current = controller
        const id = ++requestId.current
        lastQuestion.current = asked
        setError("")
        setLoading(true)

        const timer = setTimeout(() => controller.abort(), ASK_TIMEOUT_MS)
        const facts = [
            born && `Born: ${born}`,
            birthPlace && `Birth place: ${birthPlace}`,
            died && `Died: ${died}`,
            occupations.length > 0 && `Occupation: ${occupations.join(", ")}`,
            nationalities.length > 0 && `Nationality: ${nationalities.join(", ")}`,
        ].filter(Boolean).join("\n")
        const articleForAnswer = contextForQuestion({
            article,
            facts,
            question: asked,
        })

        fetch(`${apiUrl}/api/ask`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question: asked, article: articleForAnswer, title: personName }),
            signal: controller.signal,
        })
            .then(async (response) => {
                const data = await response.json().catch(() => ({}))
                if (!response.ok || typeof data.answer !== "string" || !data.answer.trim()) {
                    const message = typeof data.error === "string" && data.error.trim()
                        ? data.error.trim()
                        : "No answer came back. Try again."
                    throw new Error(message)
                }
                return {
                    text: data.answer.trim(),
                    source: typeof data.source === "string" ? data.source.trim() : "",
                    quote: typeof data.quote === "string" ? data.quote.trim() : "",
                }
            })
            .then((answer) => {
                if (requestId.current !== id) return
                setLoading(false)
                remember([
                    ...messagesRef.current,
                    { from: "atlas", text: answer.text, source: answer.source, quote: answer.quote },
                ])
            })
            .catch((err) => {
                if (requestId.current !== id) return
                setLoading(false)
                setError(errorText(err))
            })
            .finally(() => clearTimeout(timer))
    }

    function ask(rawQuestion) {
        const asked = plainQuestion(rawQuestion)
        if (loading) return
        if (!asked) {
            if (String(rawQuestion || "").trim()) setError("Type a question in plain text.")
            return
        }
        if (String(rawQuestion || "").trim().length > QUESTION_LIMIT) {
            setError(`Questions are limited to ${QUESTION_LIMIT.toLocaleString()} characters.`)
            return
        }
        remember([
            ...messagesRef.current,
            { from: "you", text: asked },
        ])
        setQuestion("")
        runAsk(asked)
    }

    function handleSubmit(event) {
        event.preventDefault()
        ask(question)
    }

    function retry() {
        if (loading || !lastQuestion.current) return
        runAsk(lastQuestion.current)
    }

    const articleReady = Boolean(article)

    return createPortal(
        <div className={open ? "ask-dock is-open" : "ask-dock"}>
            {open && (
            <div className="ask-popup" id="ask-popup">
                <div className="ask-popup-head">
                    <div>
                        <p>Ask LifeAtlas</p>
                        <span>{personName ? `Asking about ${personName}` : "Ask about this life"}</span>
                    </div>
                    <button type="button" className="chat-close" onClick={closeChat}>
                        Close
                    </button>
                </div>
                <div className="answer-window" ref={windowRef}>
                    {messages.length === 0 && !loading && !error && (
                        <div className="chat-empty">
                            <p>Ask a question about this person's life.</p>
                            <div className="chat-starters">
                                {starters.map((starter) => (
                                    <button
                                        type="button"
                                        className="chat-starter"
                                        key={starter}
                                        disabled={!articleReady}
                                        onClick={() => ask(starter)}
                                    >
                                        {starter}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                    {messages.map((message, index) => (
                    <div
                        key={index}
                        className={message.from === "you" ? "chat-you" : "chat-atlas"}
                    >
                        {message.from === "atlas" && <span className="chat-name">LifeAtlas</span>}
                        <p className="chat-text">{message.text}</p>
                        {message.from === "atlas" && message.source && (
                            <p className="chat-source">From {message.source}</p>
                        )}
                        {message.from === "atlas" && message.quote && (
                            <blockquote className="chat-quote">{message.quote}</blockquote>
                        )}
                    </div>
                    ))}
                    {loading && (
                    <div className="chat-atlas chat-loading" role="status">
                        <span className="chat-name">LifeAtlas</span>
                        <p className="chat-text">
                            Looking this up
                            <span className="chat-dots" aria-hidden="true">
                                <span></span>
                                <span></span>
                                <span></span>
                            </span>
                        </p>
                    </div>
                    )}
                    {error && !loading && (
                    <div className="chat-error" role="alert">
                        <p>{error}</p>
                        <button type="button" className="chat-retry" onClick={retry}>
                            Try again
                        </button>
                    </div>
                    )}
                </div>
                <form onSubmit={handleSubmit} className="ask-bar">
                    <label htmlFor="ask-question" className="ask-label">Your question</label>
                    <input
                        id="ask-question"
                        ref={inputRef}
                        className="ask-input"
                        type="text"
                        placeholder="Ask about this life"
                        value={question}
                        maxLength={QUESTION_LIMIT}
                        enterKeyHint="send"
                        autoComplete="off"
                        aria-describedby="ask-limit"
                        onChange={(event) => setQuestion(event.target.value.slice(0, QUESTION_LIMIT))}
                    />
                    <button
                        type="submit"
                        className="ask-button"
                        disabled={loading || !question.trim() || !articleReady}
                        title={articleReady ? undefined : "Article text is still loading"}
                        aria-label="Ask"
                    >
                        {loading ? "…" : (
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" />
                            </svg>
                        )}
                    </button>
                </form>
                <p className="ask-limit" id="ask-limit">Up to {QUESTION_LIMIT.toLocaleString()} characters.</p>
            </div>
            )}
            <button
                type="button"
                className="ask-launcher"
                aria-expanded={open}
                aria-controls="ask-popup"
                onClick={() => {
                    if (open) closeChat()
                    else setOpen(true)
                }}
            >
                {open ? "Close" : "Ask this life"}
            </button>
        </div>,
        document.body
    )
}
export default AskBox;
