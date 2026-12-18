import AskBox from "./AskBox";
import { fetchSectionText } from "../api/wikipedia";
import { useState } from "react";

function ProfileHeader({ title, description, summary, imageUrl, fullText, born, died, occupations, nationalities, birthPlace, sections }) {
    const [openId, setOpenId] = useState("")
    const [sectionText, setSectionText] = useState([])

    return (
        <>
            <div className="hero">
            <div className="hero-top">
            <h2>{title}</h2>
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
                    <img src={imageUrl} alt={title} className="portrait" />
                </div>
                )}
                {summary && (
                <p className="hero-summary">
                    <span className="quote-mark" aria-hidden="true">“</span>
                    {summary}
                </p>
                )}
            </section>
            )}
            </div>
            <div className="article-body">
            {sections.map((section) => (
                <div key={section.id}>
                    <button
                        className={openId === section.id ? "section-button is-open" : "section-button"}
                        type="button"
                        onMouseMove={(event) => {
                            const rect = event.currentTarget.getBoundingClientRect()
                            event.currentTarget.style.setProperty("--x", `${event.clientX - rect.left}px`)
                            event.currentTarget.style.setProperty("--y", `${event.clientY - rect.top}px`)
                        }}
                        onClick={() => {
                            if (openId === section.id) {
                                setOpenId("")
                                setSectionText([])
                                return
                            }
                            fetchSectionText(title, section.id).then((text) => {
                            setOpenId(section.id)
                            setSectionText(text)
                            })
                        }}
                        >
                        <span className="section-label">{section.title}</span>
                        <span className="section-icon" aria-hidden="true">
                            {openId === section.id ? "−" : "+"}
                        </span>
                    </button>
                    {openId === section.id && (
                        <div className="reading">
                            {sectionText.length === 0 ? (
                                <p className="history">No text available for this section.</p>
                            ) : (
                                sectionText.map((paragraph, index) => (
                                    <p className="history" key={index}>{paragraph}</p>
                                ))
                            )}
                        </div>
                    )}
                </div>
            ))}
            <AskBox 
            key={title} 
            article={fullText} 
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