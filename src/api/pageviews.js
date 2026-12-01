function stamp(date) {
    const year = date.getUTCFullYear()
    const month = String(date.getUTCMonth() + 1).padStart(2, "0")
    const day = String(date.getUTCDate()).padStart(2, "0")
    return `${year}${month}${day}`
}
function fetchPageviews(title) {
    const article = encodeURIComponent(title.replaceAll(" ", "_"))
    const end = new Date()
    const start = new Date()
    start.setUTCDate(end.getUTCDate() - 90)

    return fetch(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${article}/daily/${stamp(start)}/${stamp(end)}`)
        .then((response) => {
            if (!response.ok) throw new Error("Network was not ok.")
            return response.json()
        })
        .then((data) => {
            if (!data.items) {
                return []
            }
            return data.items.map((item) => {
                const raw = item.timestamp.slice(0, 8)
                return {
                    date: `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`,
                    views: item.views
                }
            })
        })
}
export default fetchPageviews;