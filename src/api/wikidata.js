
function formatFactDate(time) {
    if (!time) return ""
    const [year, month, day] = time.slice(1, 11).split("-")
    if (month === "00") return year
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
    if (day === "00") return `${months[Number(month) - 1]} ${year}`
    return `${Number(day)} ${months[Number(month) - 1]} ${year}`
  }
function readQids(claims, propertyId) {
    if (!claims[propertyId]) return []
    return claims[propertyId]
      .map((claim) => claim.mainsnak.datavalue && claim.mainsnak.datavalue.value.id)
      .filter(Boolean)
}
function fetchFacts(qid) {
    return (
        fetch(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qid}&props=claims&format=json&origin=*`)
            .then((response) => {
                if (!response.ok) throw new Error("Network was not ok")
                return response.json()
            })
            .then((data) => {
                const claims = data.entities[qid].claims
                const bornClaim = claims.P569 && claims.P569[0]
                const diedClaim = claims.P570 && claims.P570[0]
                const occupationIds = readQids(claims, "P106")
                const nationalityIds = readQids(claims, "P27")
                const birthPlaceIds = readQids(claims, "P19")

                return fetchLabels([...occupationIds, ...nationalityIds, ...birthPlaceIds]).then((labels) => {
                const noisy = new Set([
                    "statelessness",
                    "cisleithania",
                    "dual citizenship",
                ])
                const occupations = occupationIds
                    .map((id) => labels[id])
                    .filter(Boolean)
                    .filter((label) => !noisy.has(label.toLowerCase()))
                    .slice(0, 4)
                const nationalities = nationalityIds
                    .map((id) => labels[id])
                    .filter(Boolean)
                    .filter((label) => !noisy.has(label.toLowerCase()))
                    .slice(0, 3)

                const birthPlace = birthPlaceIds.map((id) => labels[id]).filter(Boolean)[0] || ""
                return {
                    born: formatFactDate(bornClaim ? bornClaim.mainsnak.datavalue.value.time : ""),
                    died: formatFactDate(diedClaim ? diedClaim.mainsnak.datavalue.value.time : ""),
                    occupations,
                    nationalities,
                    birthPlace,
                }
                })
            })
    )
}
function fetchLabels(ids) {
    if (ids.length === 0) return Promise.resolve({})

    return fetch(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids.join("|")}&props=labels&languages=en&format=json&origin=*`
    )
        .then((response) => {
            if (!response.ok) throw new Error("Network was not ok")
            return response.json()
        })
        .then((data) => {
        const labels = {}
        ids.forEach((id) => {
            const english = data.entities[id] && data.entities[id].labels.en
            if (english) labels[id] = english.value
        })
        return labels
        })
}
function fetchHumanIds(qids) {
    if (qids.length === 0) return Promise.resolve(new Set())

    return fetch(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qids.join("|")}&props=claims&format=json&origin=*`
    )
        .then((response) => {
            if (!response.ok) throw new Error("Network was not ok")
            return response.json()
        })
        .then((data) => {
            const humans = new Set()
            qids.forEach((qid) => {
                const claims = data.entities[qid] && data.entities[qid].claims && data.entities[qid].claims.P31
                const isHuman = (claims || []).some((claim) => {
                    const value = claim.mainsnak && claim.mainsnak.datavalue && claim.mainsnak.datavalue.value
                    return value && value.id === "Q5"
                })
                if (isHuman) humans.add(qid)
            })
            return humans
        })
}
export default fetchFacts
export { fetchHumanIds }