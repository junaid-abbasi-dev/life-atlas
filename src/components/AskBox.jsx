import { useState, useEffect, useRef } from "react";
import getEmbedder from "../api/embeddings"

function AskBox({ article }) {
    const [question, setQuestion] = useState("");
    const [answer, setAnswer] = useState("");
    const stored = useRef({ sentences: [], vectors: null });

    useEffect(() => {
        if (!article) return
        const sentences = article
            .split(/\.(?:["“”']+\s*|\s+)|\n+/)
            .map((sentence) => sentence.trim())
            .filter((sentence) => sentence.length > 0 && sentence.length < 400)
            .filter((sentence) => !sentence.includes("="))
            .slice(0, 40)
        setQuestion("")
        setAnswer("")
        getEmbedder().then((extractor) => {
            return extractor(sentences, {
              pooling: "mean",
              normalize: true,
            })
          }).then((output) => {
            stored.current = { sentences, vectors: output }
            console.log(stored.current.sentences.length)
          })
    }, [article])

    function handleSubmit(event) {
        event.preventDefault()
      
        getEmbedder().then((extractor) => {
          return extractor(question, {
            pooling: "mean",
            normalize: true,
          })
        }).then((output) => {
            const questionVector = output.data

            const words = question
                .toLowerCase()
                .replaceAll("?", "")
                .split(" ")
                .filter((word) => {
                    const skip = ["what", "where", "when", "who", "which", "why", "how", "does", "did", "was", "were", "his", "her"]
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
                setAnswer("I couldn't find that in the article.")
                return
            }

            getEmbedder().then((extractor) => {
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

                setAnswer(bestScore > 0.3 ? best : "I couldn't find that in the article.")
            })
        })
    }

    return (
        <>
            <h3>Ask about this article</h3>
            <form action="" onSubmit={handleSubmit}>
                <label htmlFor="">
                    Your question
                    <input 
                    type="text" 
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)} 
                    />
                </label>
                <button type="submit">Ask</button>
            </form>
            {answer && <p>{answer}</p>}
        </>
    )
}
export default AskBox;