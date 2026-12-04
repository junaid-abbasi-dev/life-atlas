import { useState, useEffect, useRef } from "react";
import getEmbedder from "../api/embeddings"
import getAnswerer from "../api/qa"; 

function AskBox({ article }) {
    const [question, setQuestion] = useState("");
    const [messages, setMessages] = useState([])
    const [loading, setLoading] = useState(false)
    const stored = useRef({ sentences: [], vectors: null });
    const requestId = useRef(0)
    const windowRef = useRef(null)

    useEffect(() => {
        if (!article) return
        const sentences = article
            .split(/\.(?:["“”']+\s*|\s+)|\n+/)
            .map((sentence) => sentence.trim())
            .filter((sentence) => sentence.length > 0 && sentence.length < 400)
            .filter((sentence) => !sentence.includes("="))
            .slice(0, 40)
        setQuestion("")
        setMessages([])
        setLoading(false)
        requestId.current += 1
        getEmbedder().then((extractor) => {
            return extractor(sentences, {
              pooling: "mean",
              normalize: true,
            })
          }).then((output) => {
            stored.current = { sentences, vectors: output }
            console.log(stored.current.sentences.length)
          })
        return () => {
            requestId.current += 1
        }
    }, [article])

    useEffect(() => {
        const node = windowRef.current
        if (node) node.scrollTop = node.scrollHeight
    }, [messages, loading])

    function handleSubmit(event) {
        event.preventDefault()
        const asked = question.trim()
        if (!asked || loading) return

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
      
        getEmbedder().then((extractor) => {
          return extractor(asked, {
            pooling: "mean",
            normalize: true,
          })
        }).then((output) => {
            const questionVector = output.data

            const words = asked
                .toLowerCase()
                .replaceAll("?", "")
                .split(" ")
                .filter((word) => {
                    const skip = ["what", "where", "when", "who", "which", "why", "how", "does", "did", "was", "were", "his", "her", "she"]
                    return word.length > 2 && !skip.includes(word)
                })

            const matches = article
                .split(/\.(?:["“”']+\s*|\s+)|\n+/)
                .map((sentence) => sentence.trim())
                .filter((sentence) => sentence.length > 0 && sentence.length < 400)
                .filter((sentence) => !sentence.includes("="))
                .map((sentence) => {
                    const tokens = sentence.toLowerCase().split(/[^a-z]+/)
                    const count = words.filter((word) =>
                        tokens.some((token) => token.startsWith(word))
                    ).length
                    return { sentence, count }
                })
                .filter((item) => item.count > 0)
                .sort((a, b) => b.count - a.count)
                .slice(0, 8)
                .map((item) => item.sentence)
            
            console.log(matches)

            if (matches.length === 0) {
                reply("I couldn't find that in the article.")
                return
            }

            return getEmbedder().then((extractor) => {
                return extractor(matches, {
                    pooling: "mean",
                    normalize: true,
                })
            }).then((sentenceOutput) => {
                const sentenceVectors = sentenceOutput.data
                const width = sentenceOutput.dims[1]
                let best = ""
                let bestScore = -1

                matches.forEach((sentence, index) => {
                    let score = 0
                    for (let i = 0; i < width; i++) {
                        score += questionVector[i] * sentenceVectors[index * width + i]
                    }
                    if (score > bestScore) {
                        bestScore = score
                        best = sentence
                    }
                })

                if (bestScore <= 0.3) {
                    reply("I couldn't find that in the article.")
                    return
                  }

                  return getAnswerer().then((answerer) => {
                    return answerer(asked, matches.join(" "))
                  }).then((output) => {
                    const text = output.score > 0.1
                      ? output.answer
                      : "I couldn't find that in the article."
                    reply(text)
                  })
            })
        }).catch(() => {
            reply("Something went wrong. Try asking again.")
        })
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
                <p key={index} className={message.from === "you" ? "chat-you" : "chat-atlas"}>
                    {message.text}
                </p>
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