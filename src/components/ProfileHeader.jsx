import AskBox from "./AskBox";
import ArticleNotes from "./ArticleNotes";
import QuickFacts from "./QuickFacts";
import { fetchSectionText } from "../api/wikipedia";
import { useEffect, useRef, useState } from "react";

function previewStart(paragraphs) {
    if (!paragraphs || paragraphs.length === 0) {
        return { paragraphs: [], clamped: false }
    }
    if (paragraphs.length === 1) {
        const text = paragraphs[0]
        if (text.length <= 280) return { paragraphs, clamped: false }
        const cutAt = Math.max(80, Math.floor(text.length * 0.2))
        const sentence = text.lastIndexOf(". ", cutAt)
        const space = text.lastIndexOf(" ", cutAt)
        const cut = sentence > text.length * 0.1 ? sentence + 1 : (space > 0 ? space : cutAt)
        return { paragraphs: [text.slice(0, cut).trim()], clamped: true }
    }
    const shown = Math.max(1, Math.ceil(paragraphs.length * 0.2))
    if (shown >= paragraphs.length) return { paragraphs, clamped: false }
    return { paragraphs: paragraphs.slice(0, shown), clamped: true }
}

function ProfileHeader({
    title,
    description,
    summary,
    imageUrl,
    fullText,
    born,
    died,
    occupations,
    nationalities,
    birthPlace,
    factsReady,
    sections,
    personId,
    signedIn,
    saved,
    onSave,
    onNeedSignIn,
}) {
    const [sectionTexts, setSectionTexts] = useState({})
    const [activeId, setActiveId] = useState("")
    const [expandedId, setExpandedId] = useState("")
    const [progress, setProgress] = useState(0)
    const [showTop, setShowTop] = useState(false)
    const sectionNode = useRef(null)
    const jumpAfterOpen = useRef(false)
    const personName = title.replaceAll("_", " ")
    const years = born || died ? `${born}${born && died ? " — " : ""}${died}` : ""
    const metaLine = [years, occupations[0], nationalities[0], birthPlace].filter(Boolean).join(" · ")
    const readingSections = sections.filter((section) => {
        const label = section.title.toLowerCase()
        return !["references", "further reading", "external links", "see also", "explanatory notes", "notes"].includes(label)
    })
    const currentId = readingSections.some((section) => section.id === activeId)
        ? activeId
        : (readingSections[0]?.id || "")
    const currentIndex = readingSections.findIndex((section) => section.id === currentId)
    const currentSection = currentIndex >= 0 ? readingSections[currentIndex] : null
    const previousSection = currentIndex > 0 ? readingSections[currentIndex - 1] : null
    const nextSection = currentIndex >= 0 && currentIndex < readingSections.length - 1
        ? readingSections[currentIndex + 1]
        : null
    const currentText = currentId ? sectionTexts[currentId] : undefined
    const expanded = expandedId === currentId
    const preview = currentText ? previewStart(currentText) : { paragraphs: [], clamped: false }
    const visibleText = expanded || !preview.clamped ? (currentText || []) : preview.paragraphs
    const showReadMore = Boolean(currentText && preview.clamped && !expanded)

    useEffect(() => {
        function updateProgress() {
            const root = document.documentElement
            const max = root.scrollHeight - window.innerHeight
            setProgress(max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0)
            setShowTop(window.scrollY > 320)
        }
        updateProgress()
        window.addEventListener("scroll", updateProgress, { passive: true })
        window.addEventListener("resize", updateProgress)
        return () => {
            window.removeEventListener("scroll", updateProgress)
            window.removeEventListener("resize", updateProgress)
        }
    }, [title, currentId, currentText])

    useEffect(() => {
        if (!title || !currentId || currentText !== undefined) return undefined
        let ignore = false
        fetchSectionText(title, currentId)
            .then((text) => {
                if (ignore) return
                setSectionTexts((current) => ({ ...current, [currentId]: text }))
            })
            .catch(() => {
                if (ignore) return
                setSectionTexts((current) => ({ ...current, [currentId]: [] }))
            })
        return () => {
            ignore = true
        }
    }, [title, currentId, currentText])

    useEffect(() => {
        if (!jumpAfterOpen.current || currentText === undefined) return
        jumpAfterOpen.current = false
        sectionNode.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }, [currentId, currentText])

    function jumpToSection(section) {
        if (section.id === currentId) {
            sectionNode.current?.scrollIntoView({ behavior: "smooth", block: "start" })
            return
        }
        jumpAfterOpen.current = true
        setActiveId(section.id)
    }

    function closeSection() {
        setExpandedId("")
        sectionNode.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

    function scrollToTop() {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })
    }

    return (
        <>
            <div className="story-progress" aria-hidden="true">
                <span style={{ width: `${progress}%` }} />
            </div>
            {showTop && (
                <button type="button" className="story-top" onClick={scrollToTop}>
                    Back to top
                </button>
            )}
            <header className="hero">
                <p className="story-kicker">Life</p>
                <h1>{personName}</h1>
                {description && <p className="hero-lead">{description}</p>}
                <div className="story-byline">
                    <div className="story-byline-copy">
                        <p className="story-source-name">From Wikipedia</p>
                        {metaLine && <p className="story-meta">{metaLine}</p>}
                    </div>
                    <button
                        type="button"
                        className={saved ? "story-save is-saved" : "story-save"}
                        onClick={onSave}
                        disabled={!title}
                        aria-pressed={saved}
                        aria-label={saved ? "Unsave" : "Save"}
                    >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M7 4.75h10A1.25 1.25 0 0 1 18.25 6v13.1L12 15.4 5.75 19.1V6A1.25 1.25 0 0 1 7 4.75z" />
                        </svg>
                        {saved ? "Saved" : "Save"}
                    </button>
                </div>
                {imageUrl && (
                    <figure className="hero-photo">
                        <img src={imageUrl} alt={personName} className="portrait" />
                        <figcaption>{personName}</figcaption>
                    </figure>
                )}
                {summary && <p className="hero-summary">{summary}</p>}
                <QuickFacts
                    born={born}
                    died={died}
                    occupations={occupations}
                    nationalities={nationalities}
                    birthPlace={birthPlace}
                    factsReady={factsReady}
                />
            </header>
            {readingSections.length > 0 && (
                <nav className="story-contents" aria-label="Contents">
                    <p className="story-contents-label">Contents</p>
                    <ol>
                        {readingSections.map((section, index) => (
                            <li key={section.id}>
                                <button
                                    type="button"
                                    className={section.id === currentId ? "is-active" : undefined}
                                    aria-current={section.id === currentId ? "true" : undefined}
                                    onClick={() => jumpToSection(section)}
                                >
                                    <span>{String(index + 1).padStart(2, "0")}</span>
                                    {section.title}
                                </button>
                            </li>
                        ))}
                    </ol>
                </nav>
            )}
            <div className="article-body">
                {currentSection && (
                    <section
                        className="story-section"
                        id={`section-${currentSection.id}`}
                        ref={sectionNode}
                    >
                        <h2 className="story-heading">{currentSection.title}</h2>
                        <div className={showReadMore ? "reading is-clamped" : "reading"}>
                            {currentText === undefined ? (
                                <div className="article-loading" role="status" aria-label={`Loading ${currentSection.title}`} />
                            ) : currentText.length === 0 ? (
                                <p className="history">No text available for this section.</p>
                            ) : (
                                visibleText.map((paragraph, index) => (
                                    <p className="history" key={index}>{paragraph}</p>
                                ))
                            )}
                            {showReadMore && (
                                <div className="story-read-more">
                                    <button type="button" onClick={() => setExpandedId(currentId)}>
                                        Read more
                                    </button>
                                </div>
                            )}
                            {expanded && preview.clamped && (
                                <div className="story-close">
                                    <button type="button" onClick={closeSection}>
                                        Close
                                    </button>
                                </div>
                            )}
                        </div>
                        {(previousSection || nextSection) && (
                            <div className="story-pager">
                                {previousSection ? (
                                    <button type="button" onClick={() => jumpToSection(previousSection)}>
                                        Previous: {previousSection.title}
                                    </button>
                                ) : <span />}
                                {nextSection && (
                                    <button type="button" onClick={() => jumpToSection(nextSection)}>
                                        Next: {nextSection.title}
                                    </button>
                                )}
                            </div>
                        )}
                    </section>
                )}
                <ArticleNotes
                    personId={personId}
                    signedIn={signedIn}
                    onSave={onSave}
                    onNeedSignIn={onNeedSignIn}
                />
                <p className="story-credit">
                    Text from{" "}
                    <a href={`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`}>
                        Wikipedia
                    </a>
                    , licensed under CC BY-SA.
                </p>
            </div>
            <AskBox
                key={title}
                article={fullText}
                title={title}
                personId={personId}
                born={born}
                died={died}
                occupations={occupations}
                nationalities={nationalities}
                birthPlace={birthPlace}
            />
        </>
    )
}
export default ProfileHeader;
