const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:5555"

function localChatKey(title) {
    return "lifeatlas.chat." + String(title || "").replaceAll(" ", "_")
}

export function readLocalChat(title) {
    try {
        const data = JSON.parse(localStorage.getItem(localChatKey(title)) || "[]")
        return Array.isArray(data) ? data : []
    } catch {
        return []
    }
}

export function writeLocalChat(title, messages) {
    localStorage.setItem(localChatKey(title), JSON.stringify(messages.slice(-40)))
}

export function loadChat({ title, personId, headers }) {
    const local = readLocalChat(title)
    if (!personId) return Promise.resolve(local)
    return fetch(`${apiUrl}/people/${personId}/chat`, { headers })
        .then((response) => (response.ok ? response.json() : []))
        .then((rows) => {
            const remote = Array.isArray(rows) ? rows : []
            if (remote.length) return remote
            if (!local.length) return []
            return saveChat({ title, personId, headers, messages: local }).then(() => local)
        })
        .catch(() => local)
}

export function saveChat({ title, personId, headers, messages }) {
    writeLocalChat(title, messages)
    if (!personId) return Promise.resolve(messages)
    return fetch(`${apiUrl}/people/${personId}/chat`, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
    }).then((response) => (response.ok ? response.json() : messages))
        .catch(() => messages)
}
