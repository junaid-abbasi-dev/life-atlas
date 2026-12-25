const TOKEN_KEY = "lifeatlas.token"
const EMAIL_KEY = "lifeatlas.email"
const USERNAME_KEY = "lifeatlas.username"

export function readSession() {
    return {
        token: localStorage.getItem(TOKEN_KEY) || "",
        email: localStorage.getItem(EMAIL_KEY) || "",
        username: localStorage.getItem(USERNAME_KEY) || "",
    }
}

export function authHeaders(extra = {}) {
    const { token } = readSession()
    return {
        ...extra,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
}

export function saveSession(data) {
    localStorage.setItem(TOKEN_KEY, data.token)
    localStorage.setItem(EMAIL_KEY, data.email)
    localStorage.setItem(USERNAME_KEY, data.username || "")
}

export function clearSession() {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(EMAIL_KEY)
    localStorage.removeItem(USERNAME_KEY)
}
