import QuickFacts from "./QuickFacts";
import PageViewsChart from "./PageViewsChart";
import AskBox from "./AskBox";
import { fetchSectionText } from "../api/wikipedia";
import { useState, useEffect } from "react";

function ProfileHeader({ title, description, summary, imageUrl, fullText, born, died, occupations, nationalities, pageviews, sections }) {
    const [openId, setOpenId] = useState("")
    const [sectionText, setSectionText] = useState("")

    useEffect(() => {
        setOpenId("")
        setSectionText("")
    }, [title])

    return (
        <>
            <div className="hero">
                
            <div className="hero-top">
            <h2>{title}</h2>
            {(born || died) && (
                <p className="hero-years">
                {born}{born && died ? " — " : ""}{died}
                </p>
            )}
            </div>
                {description && <p className="hero-lead">{description}</p>}
                {summary && <p className="hero-summary">{summary}</p>}
                {imageUrl && (
                <div className="hero-photo">
                    <img src={imageUrl} alt={title} className="portrait" />
                </div>
                )}
            </div>
            <QuickFacts 
                born={born} 
                died={died}
                occupations={occupations}
                nationalities={nationalities}
            />
            <PageViewsChart points={pageviews} />
            {sections.map((section) => (
                <div key={section.id}>
                    <button
                        className="section-button"
                        type="button"
                        onClick={() => {
                            if (openId === section.id) {
                                setOpenId("")
                                setSectionText("")
                                return
                            }
                            fetchSectionText(title, section.id).then((text) => {
                            setOpenId(section.id)
                            setSectionText(text)
                            })
                        }}
                        >
                        {section.title}
                    </button>
                    {openId === section.id && (
                        <p className="history">{sectionText}</p>
                    )}
                </div>
            ))}
            <AskBox article={fullText} />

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