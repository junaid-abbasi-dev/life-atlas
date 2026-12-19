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
            doc.querySelectorAll(
                "style, script, .error, .mw-editsection, .navbox, .sistersitebox, .mw-references-wrap > style"
            ).forEach((node) => node.remove())

            const clean = (text) => text
                .replace(/\[\d+\](?::\s*\d+)?/g, "")
                .replace(/\s+/g, " ")
                .trim()
            const usable = (text) =>
                text.length > 0 &&
                !text.startsWith(".mw-parser-output") &&
                !/cite error:/i.test(text)

            const paragraphs = [...doc.querySelectorAll("p")]
                .map((p) => clean(p.textContent || ""))
                .filter(usable)

            // References / Further reading / External links are mostly lists, not <p> tags.
            // Keep .references content here so those sections are not emptied.
            const referenceItems = [...doc.querySelectorAll("ol.references > li, .reflist li")]
                .map((li) => clean(li.textContent || ""))
                .filter(usable)
            const otherItems = [...doc.querySelectorAll("ul > li, ol > li")]
                .map((li) => clean(li.textContent || ""))
                .filter(usable)
            const listItems = referenceItems.length > 0 ? referenceItems : otherItems

            if (paragraphs.length > 0 && listItems.length === 0) {
                return paragraphs
            }
            if (listItems.length > 0 && paragraphs.length === 0) {
                return listItems.slice(0, 40)
            }
            if (paragraphs.length > 0) {
                return paragraphs
            }

            const fallback = (doc.body.textContent || "")
                .split(/\n+/)
                .map((line) => clean(line))
                .filter(usable)
            return fallback.slice(0, 40)
        })
}
function resolvedTitle(query, title) {
    let next = title
    const normalized = (query.normalized || []).find((item) => item.from === next)
    if (normalized) next = normalized.to
    const redirect = (query.redirects || []).find((item) => item.from === next)
    if (redirect) next = redirect.to
    return next
}

function fetchCards(titles) {
    if (titles.length === 0) return Promise.resolve([])
    const params = new URLSearchParams({
        action: "query",
        format: "json",
        origin: "*",
        redirects: "1",
        prop: "pageimages|description|pageprops",
        piprop: "thumbnail",
        pithumbsize: "480",
        ppprop: "wikibase_item",
        titles: titles.join("|"),
    })
    return fetch(`https://en.wikipedia.org/w/api.php?${params}`)
        .then((response) => {
            return fetchResponse(response)
        })
        .then((data) => {
            const query = data.query || {}
            const pages = Object.values(query.pages || {})
            return titles.map((title) => {
                const wanted = resolvedTitle(query, title)
                const page = pages.find((item) => item.title === wanted)
                if (!page || page.missing !== undefined) {
                    return { title, description: "", imageUrl: "", qid: "" }
                }
                return {
                    title: page.title,
                    description: page.description || "",
                    imageUrl: page.thumbnail ? page.thumbnail.source : "",
                    qid: page.pageprops ? page.pageprops.wikibase_item || "" : "",
                }
            })
        })
}
export { fetchSummary, fetchArticle, fetchSection, fetchSectionText, fetchCards }