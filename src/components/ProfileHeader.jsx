import QuickFacts from "./QuickFacts";
import PageViewsChart from "./PageViewsChart";
import AskBox from "./AskBox";
import { fetchSectionText } from "../api/wikipedia";
import { useState } from "react";

function ProfileHeader({ title, description, summary, imageUrl, fullText, born, died, occupations, nationalities, birthPlace, factsReady, pageviews, sections }) {
    const [openId, setOpenId] = useState("")
    const [sectionText, setSectionText] = useState([])

    return (
        <>
            <div className="hero">
                
            <div className="hero-banner">
            <div className="hero-copy">
            <div className="hero-top">
            <h2>{title}</h2>
            {(born || died) && (
                <p className="hero-years">
                {born}{born && died ? " — " : ""}{died}
                </p>
            )}
            </div>
                {description && <p className="hero-lead">{description}</p>}
            </div>
            <QuickFacts
                born={born}
                died={died}
                occupations={occupations}
                nationalities={nationalities}
                factsReady={factsReady}
            />
            </div>
                {imageUrl && (
                <div className="hero-photo">
                    <img src={imageUrl} alt={title} className="portrait" />
                </div>
                )}
                {summary && <p className="hero-summary">{summary}</p>}
            </div>
            <PageViewsChart points={pageviews} />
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
        </>
    )
}
export default ProfileHeader;