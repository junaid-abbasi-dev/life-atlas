import { useState, useEffect, useRef } from "react";
import getEmbedder from "../api/embeddings"
import getAnswerer from "../api/qa";
const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:5555"

const STOP_WORDS = new Set([
    "what", "where", "when", "who", "which", "why", "how",
    "does", "did", "was", "were", "his", "her", "she", "him",
    "the", "and", "for", "are", "you", "about", "many", "much",
    "from", "that", "this", "with", "have", "has", "had", "their",
    "them", "they", "into", "over", "can", "could", "would",
    "should", "been", "being", "your", "our", "out", "any", "all",
])

const EMBED_MIN = 0.28
const QA_MIN = 0.35
const CONTEXT_SENTENCES = 2

function splitSentences(article) {
    return article
        .split(/\.(?:["“”']+\s*|\s+)|\n+/)
        .map((sentence) => sentence.trim())
        .filter((sentence) => sentence.length > 24 && sentence.length < 500)
        .filter((sentence) => !sentence.includes("="))
        .filter((sentence) => sentence.split(/\s+/).length >= 8)
        .filter((sentence) => !/^list of\b/i.test(sentence) && !/\s+:\s+/.test(sentence))
}

function questionWords(asked) {
    return asked
        .toLowerCase()
        .replace(/[?.,!;:"']/g, "")
        .split(/\s+/)
        .filter((word) => word.length > 2 && !STOP_WORDS.has(word))
}

function variants(word) {
    const forms = new Set([word])
    if (word === "favorite") forms.add("favourite")
    if (word === "favourite") forms.add("favorite")
    if (word === "color") forms.add("colour")
    if (word === "colour") forms.add("color")
    if (word.endsWith("ies") && word.length > 4) forms.add(word.slice(0, -3) + "y")
    if (word.endsWith("es") && word.length > 4) forms.add(word.slice(0, -2))
    if (word.endsWith("s") && word.length > 3) forms.add(word.slice(0, -1))
    if (word.endsWith("ed") && word.length > 4) {
        forms.add(word.slice(0, -2))
        forms.add(word.slice(0, -1))
    }
    if (word.endsWith("ing") && word.length > 5) {
        forms.add(word.slice(0, -3))
        forms.add(word.slice(0, -3) + "e")
    }
    forms.add(word + "s")
    forms.add(word + "es")
    forms.add(word + "ed")
    forms.add(word + "ing")
    forms.add(word + "ion")
    forms.add(word.slice(0, -1) + "ion")
    return [...forms]
}

function tokenMatches(token, word) {
    if (token === word) return true
    return variants(word).some((form) =>
        token === form ||
        (form.length >= 4 && token.startsWith(form)) ||
        (token.length >= 4 && form.startsWith(token))
    )
}

function keywordCount(sentence, words) {
    const tokens = sentence.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
    return words.filter((word) => tokens.some((token) => tokenMatches(token, word))).length
}

function retrievalWords(words, sentences) {
    if (words.length === 0) return words
    const rare = words.filter((word) => {
        const hits = sentences.filter((sentence) => keywordCount(sentence, [word]) > 0).length
        return hits > 0 && hits < sentences.length * 0.15
    })
    return rare.length > 0 ? rare : words
}

function cosineScores(questionVector, sentenceOutput) {
    const sentenceVectors = sentenceOutput.data
    const width = sentenceOutput.dims[1]
    const count = sentenceOutput.dims[0]
    const scores = []
    for (let index = 0; index < count; index++) {
        let score = 0
        for (let i = 0; i < width; i++) {
            score += questionVector[i] * sentenceVectors[index * width + i]
        }
        scores.push(score)
    }
    return scores
}

function phraseBoost(sentence, asked, title) {
    const question = asked.toLowerCase()
    const text = sentence.toLowerCase()
    let boost = 0

    if (/\bborn\b/.test(question) && /\bwas born\b/.test(text)) {
        boost += 0.18
    }
    if (title) {
        const parts = title.toLowerCase().split(/\s+/).filter((part) => part.length > 2)
        if (parts.some((part) => text.includes(part)) && /\bwas born\b/.test(text)) {
            boost += 0.25
        }
    }
    if (/\b(son|daughter|child|wife|husband)\b/.test(text) && /\bborn\b/.test(text)) {
        boost -= 0.25
    }
    if (/\bnobel\b/.test(question) && /\b(two|twice)\b/.test(text) && /\bnobel\b/.test(text)) {
        boost += 0.1
    }
    return boost
}

function findSourceSentence(answer, sentences) {
    const needle = answer.trim().toLowerCase()
    if (!needle) return ""
    const direct = sentences.find((sentence) =>
        sentence.toLowerCase().includes(needle)
    )
    if (direct) return direct

    const answerTokens = needle.split(/[^a-z0-9]+/).filter((token) => token.length > 2)
    if (answerTokens.length === 0) return sentences[0] || ""

    let best = ""
    let bestHits = 0
    sentences.forEach((sentence) => {
        const lower = sentence.toLowerCase()
        const hits = answerTokens.filter((token) => lower.includes(token)).length
        if (hits > bestHits) {
            bestHits = hits
            best = sentence
        }
    })
    return bestHits > 0 ? best : (sentences[0] || "")
}

function AskBox({ article, title = "", born = "", died = "", occupations = [], nationalities = [], birthPlace = "" }) {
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

        function reply(text, source = "") {
            if (requestId.current !== id) return
            setLoading(false)
            setMessages((current) => [
                ...current,
                { from: "atlas", text, source },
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
                    {message.from === "atlas" && message.source && (
                        <p className="chat-source">
                            <span className="chat-source-label">From the article</span>
                            {message.source}
                        </p>
                    )}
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
