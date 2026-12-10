
// Placeholder for a future server-side answer path.
export async function answerFromArticle(question, article, apiKey) {
    const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
                systemInstruction: {
                    parts: [
                        {
                            text: "Answer only from the article. If the article does not say it, reply exactly: I couldn't find that in the article. Use one or two short sentences."
                        }
                    ]
                },
                contents: [
                    {
                        role: "user",
                        parts: [
                            { text: article + "\n\nQuestion: " + question}
                        ],
                    },
                ],
            }),
        }
    )

    const data = await response.json()
    if (!response.ok) {
        return "The answer service is busy. Try again in a moment."
    }
    const parts = data?.candidates?.[0]?.content?.parts
    if (!Array.isArray(parts) || parts.length === 0) {
        return "The answer service is busy. Try again in a moment."
    }
    const text = parts
        .filter((part) => part.text && !part.thought)
        .map((part) => part.text)
        .join("")
    return text || "I couldn't find that in the article."
}
