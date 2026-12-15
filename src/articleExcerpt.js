const STOP_WORDS = new Set([
  "what", "did", "does", "she", "he", "they", "the", "and", "for", "with",
  "from", "that", "this", "her", "his", "their", "was", "were", "who",
  "when", "where", "why", "how", "about", "have", "has", "had", "are",
  "you", "your", "into", "than", "then", "them", "been", "which", "while",
  "after", "before", "also", "only", "just", "not", "but", "its",
])

// Short questions often use a different word than the article ("win" vs "Nobel Prize").
const RELATED = {
  win: ["won", "winner", "award", "awarded", "prize", "honour", "honor", "nobel"],
  won: ["win", "award", "awarded", "prize", "honour", "honor", "nobel"],
  award: ["awarded", "prize", "nobel", "honour", "honor", "won"],
  prize: ["award", "awarded", "nobel", "won"],
  die: ["died", "death"],
  died: ["death"],
  death: ["died"],
  born: ["birth"],
  birth: ["born"],
}

function keywords(question) {
  const words = (String(question || "").toLowerCase().match(/[a-z0-9]{3,}/g) || [])
    .filter((word) => !STOP_WORDS.has(word))
  const terms = new Set(words)
  for (const word of words) {
    for (const extra of RELATED[word] || []) terms.add(extra)
  }
  return [...terms]
}

function paragraphsOf(article) {
  return String(article || "")
    .replace(/\r\n/g, "\n")
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 40 && !/^=+.*=+$/.test(paragraph))
}

function mentions(paragraph, term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return new RegExp(`\\b${escaped}\\b`, "i").test(paragraph)
}

// A full Wikipedia extract makes the Gemini call hang. Keep the opening
// and the paragraphs that share words with the question.
export function excerptForQuestion(article, question, limit) {
  const text = String(article || "").replace(/\r\n/g, "\n").trim()
  if (!text || limit <= 0) return ""
  if (text.length <= limit) return text

  const paragraphs = paragraphsOf(text)
  if (paragraphs.length === 0) return text.slice(0, limit)

  const terms = keywords(question)
  const chosen = []
  let used = 0
  const leadBudget = Math.min(1600, limit)

  for (const paragraph of paragraphs) {
    if (used >= leadBudget) break
    if (used + paragraph.length + 2 > limit) break
    chosen.push(paragraph)
    used += paragraph.length + 2
  }

  const chosenSet = new Set(chosen)
  const ranked = paragraphs
    .filter((paragraph) => !chosenSet.has(paragraph))
    .map((paragraph, index) => ({
      paragraph,
      index,
      score: terms.reduce((total, term) => total + (mentions(paragraph, term) ? 1 : 0), 0),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)

  for (const item of ranked) {
    if (used + item.paragraph.length + 2 > limit) continue
    chosen.push(item.paragraph)
    used += item.paragraph.length + 2
  }

  return chosen.join("\n\n").slice(0, limit)
}

export function contextForQuestion({ article, facts = "", question, limit = 2800 }) {
  const factBlock = String(facts || "").trim()
  const room = factBlock ? Math.max(0, limit - factBlock.length - 2) : limit
  const excerpt = excerptForQuestion(article, question, room)
  return [factBlock, excerpt].filter(Boolean).join("\n\n").slice(0, limit)
}
