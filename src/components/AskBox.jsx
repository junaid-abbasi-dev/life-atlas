import { useState, useEffect, useRef } from "react";
import getEmbedder from "../api/embeddings"
import getAnswerer from "../api/qa";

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

function buildArticleText({ article, title, born, died, occupations, nationalities, birthPlace }) {
    const who = title || "This person"
    const factLines = [
        born && `${who} was born on ${born}.`,
        birthPlace && `${who} was born in ${birthPlace}.`,
        died && `${who} died on ${died}.`,
        occupations.length > 0 && `${who} worked as ${occupations.join(", ")}.`,
        nationalities.length > 0 && `${who} was ${nationalities.join(" and ")}.`,
    ].filter(Boolean)

    return [...factLines, article].join("\n\n")
}

function askServer(question, article) {
    return fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, article }),
    }).then(async (response) => {
        if (!response.ok) throw new Error("ask unavailable")
        const data = await response.json()
        if (!data?.answer) throw new Error("empty answer")
        return data.answer
    })
}

function askLocally(asked, article, title) {
    const words = questionWords(asked)
    const sentences = splitSentences(article)
    const focus = retrievalWords(words, sentences)

    // If a content word from the question never appears in the article,
    // prefer "I couldn't find that" over guessing from a partial match.
    const absent = words.filter((word) =>
        !sentences.some((sentence) => keywordCount(sentence, [word]) > 0)
    )
    if (absent.length > 0) {
        return Promise.resolve({
            answer: "I couldn't find that in the article.",
            source: "",
        })
    }

    const ranked = sentences
        .map((sentence) => ({
            sentence,
            focus: focus.length === 0 ? 1 : keywordCount(sentence, focus),
            broad: words.length === 0 ? 0 : keywordCount(sentence, words),
        }))
        .filter((item) => item.focus > 0)
        .sort((a, b) => b.focus - a.focus || b.broad - a.broad)
        .slice(0, 40)
        .map((item) => item.sentence)

    if (ranked.length === 0) {
        return Promise.resolve({
            answer: "I couldn't find that in the article.",
            source: "",
        })
    }

    const focusWeight = focus.length <= 1 ? 0.25 : 0.55
    const fullWeight = 1 - focusWeight

    return getEmbedder()
        .then((extractor) =>
            Promise.all([
                extractor(asked, { pooling: "mean", normalize: true }),
                extractor(focus.join(" ") || asked, { pooling: "mean", normalize: true }),
                extractor(ranked, { pooling: "mean", normalize: true }),
            ])
        )
        .then(([fullOutput, focusOutput, sentenceOutput]) => {
            const fullScores = cosineScores(fullOutput.data, sentenceOutput)
            const focusScores = cosineScores(focusOutput.data, sentenceOutput)

            const scored = ranked
                .map((sentence, index) => {
                    const raw = fullWeight * fullScores[index] + focusWeight * focusScores[index]
                    const boost = 0.08 * keywordCount(sentence, focus) + phraseBoost(sentence, asked, title)
                    return { sentence, score: raw + boost, raw }
                })
                .sort((a, b) => b.score - a.score)

            const context = scored
                .filter((item) => item.raw >= EMBED_MIN)
                .slice(0, CONTEXT_SENTENCES)

            if (context.length === 0) {
                return {
                    answer: "I couldn't find that in the article.",
                    source: "",
                }
            }

            const contextSentences = context.map((item) => item.sentence)

            return getAnswerer()
                .then((answerer) => answerer(asked, contextSentences.join(" ")))
                .then((output) => {
                    if (!output || output.score < QA_MIN || !output.answer?.trim()) {
                        return {
                            answer: "I couldn't find that in the article.",
                            source: "",
                        }
                    }

                    const answer = output.answer.trim()
                    return {
                        answer,
                        source: findSourceSentence(answer, contextSentences),
                    }
                })
        })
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

        const articleForAnswer = buildArticleText({
            article,
            title,
            born,
            died,
            occupations,
            nationalities,
            birthPlace,
        })

        // GitHub Pages has no /api/ask. Use the browser models there.
        // In local `npm run dev`, try Gemini first, then fall back.
        const serverAsk = import.meta.env.DEV
            ? askServer(asked, articleForAnswer)
            : Promise.reject(new Error("skip server"))

        serverAsk
            .then((answer) => reply(answer))
            .catch(() =>
                askLocally(asked, articleForAnswer, title)
                    .then(({ answer, source }) => reply(answer, source))
                    .catch(() => reply("Something went wrong. Try asking again."))
            )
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
