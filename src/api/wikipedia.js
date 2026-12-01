function fetchSummary(title) {
    return fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
    )
        .then((response) => {
            if (!response.ok) throw new Error("Network was not ok")
            return response.json()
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
            if (!response.ok) throw new Error("Network was not ok")
            return response.json()
        })
        .then((data) => {
            const page = Object.values(data.query.pages)[0]
            return page.extract || ""
        })
}
export { fetchSummary, fetchArticle }