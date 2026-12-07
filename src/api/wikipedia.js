function fetchResponse(response) {
    if (!response.ok) throw new Error("Network was not ok")
        return response.json()
}
function fetchSummary(title) {
    return fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
    )
        .then((response) => {
            return fetchResponse(response)
        })
        .then((data) => {
            return {
              description: data.description,
              summary: data.extract,
              imageUrl: data.thumbnail ? data.thumbnail.source : "",
              qid: data.wikibase_item || "",
            }
          })
}
function fetchArticle(title) {
    return fetch(`https://en.wikipedia.org/w/api.php?action=query&redirects=1&prop=extracts&explaintext=1&exlimit=1&titles=${encodeURIComponent(title)}&format=json&origin=*`)
        .then((response) => {
            return fetchResponse(response)
        })
        .then((data) => {
            const page = Object.values(data.query.pages)[0]
            return page.extract || ""
        })
}
function fetchSection(title) {
    return fetch(`https://en.wikipedia.org/w/api.php?action=parse&redirects=1&page=${encodeURIComponent(title)}&prop=sections&format=json&origin=*`)
        .then((response) => {
            return fetchResponse(response)
        })
        .then((data) => {
            if (!data.parse || !data.parse.sections) return []
            return data.parse.sections
                .filter((section) => section.toclevel === 1)
                .map((section) => {
                    const doc = new DOMParser().parseFromString(section.line, "text/html")
                    doc.querySelectorAll("style, script, .references, .error").forEach((node) => node.remove())
                    return {
                        id: section.index,
                        title: doc.body.textContent,
                    }
                })
        })
}
function fetchSectionText(title, sectionId) {
    return fetch(`https://en.wikipedia.org/w/api.php?action=parse&redirects=1&page=${encodeURIComponent(title)}&prop=text&section=${sectionId}&disabletoc=1&disableeditsection=1&format=json&origin=*`)
        .then((response) => {
            return fetchResponse(response)
        })
        .then((data) => {
            const html = data.parse.text["*"]
            const doc = new DOMParser().parseFromString(html, "text/html")
            doc.querySelectorAll("style, script, .references, .error").forEach((node) => node.remove())
            const paragraphs = [...doc.querySelectorAll("p")]
                .map((p) => p.textContent.trim())
                .filter((text) => text.length > 0)
            return paragraphs
        })
}
export { fetchSummary, fetchArticle, fetchSection, fetchSectionText }