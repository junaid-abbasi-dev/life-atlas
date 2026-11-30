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
            }
          })
}
export { fetchSummary, fetchArticle }