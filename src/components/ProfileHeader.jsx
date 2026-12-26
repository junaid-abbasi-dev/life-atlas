import AskBox from "./AskBox";
import ArticleNotes from "./ArticleNotes";
import { fetchSectionText } from "../api/wikipedia";
import { useState } from "react";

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
    sections,
    personId,
    signedIn,
    onSave,
    onNeedSignIn,
}) {
    const [openSections, setOpenSections] = useState({})

    function toggleSection(section) {
        if (openSections[section.id]) {
            setOpenSections((current) => {
                const next = { ...current }
                delete next[section.id]
                return next
            })
            return
        }
        setOpenSections((current) => ({
            ...current,
            [section.id]: { loading: true, text: [] },
        }))
        fetchSectionText(title, section.id).then((text) => {
            setOpenSections((current) => {
                if (!current[section.id]) return current
                return {
                    ...current,
                    [section.id]: { loading: false, text },
                }
            })
        })
    }

    return (
        <>
            <div className="hero">
            <div className="hero-top">
            <h2>{title.replaceAll("_", " ")}</h2>
            </div>
            <div className="hero-meta">
                {description && <p className="hero-lead">{description}</p>}
                {(born || died) && (
                <p className="hero-years">
                {born}{born && died ? " — " : ""}{died}
                </p>
                )}
            </div>
            {(imageUrl || summary) && (
            <section className="hero-intro">
                {imageUrl && (
                <div className="hero-photo">
                    <img src={imageUrl} alt={title.replaceAll("_", " ")} className="portrait" />
                </div>
                )}
                {summary && (
                <p className="hero-summary">{summary}</p>
                )}
            </section>
            )}
            </div>
            <div className="article-body">
            <ArticleNotes
                personId={personId}
                signedIn={signedIn}
                onSave={onSave}
                onNeedSignIn={onNeedSignIn}
            />
            {sections.map((section) => {
                const opened = openSections[section.id]
                return (
                <div key={section.id}>
                    <button
                        className={opened ? "section-button is-open" : "section-button"}
                        type="button"
                        onMouseMove={(event) => {
                            const rect = event.currentTarget.getBoundingClientRect()
                            event.currentTarget.style.setProperty("--x", `${event.clientX - rect.left}px`)
                            event.currentTarget.style.setProperty("--y", `${event.clientY - rect.top}px`)
                        }}
                        onClick={() => toggleSection(section)}
                        >
                        <span className="section-label">{section.title}</span>
                        <span className="section-icon" aria-hidden="true">
                            {opened ? "−" : "+"}
                        </span>
                    </button>
                    {opened && (
                        <div className="reading">
                            {opened.loading ? (
                                <div className="article-loading" role="status" aria-label={`Loading ${section.title}`} />
                            ) : opened.text.length === 0 ? (
                                <p className="history">No text available for this section.</p>
                            ) : (
                                opened.text.map((paragraph, index) => (
                                    <p className="history" key={index}>{paragraph}</p>
                                ))
                            )}
                        </div>
                    )}
                </div>
                )
            })}
            <AskBox 
            key={title} 
            article={fullText}
            title={title}
            personId={personId}
            born={born}
            died={died}
            occupations={occupations}
            nationalities={nationalities}
            birthPlace={birthPlace} />

            <p>
            Text from{" "}
            <a href={`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`}>
                Wikipedia
            </a>
            , licensed under CC BY-SA.
            </p>
            </div>
        </>
    )
}
export default ProfileHeader;
