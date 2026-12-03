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
            {imageUrl && <img src={imageUrl} alt={title}/>}
            <h2>{title}</h2>
            <p>{description}</p>
            <p>{summary}</p>
            <QuickFacts 
                born={born} 
                died={died}
                occupations={occupations}
                nationalities={nationalities}
            />
            <PageViewsChart points={pageviews} />
            {fullText && (
                <>
                    <h3>Full history</h3>
                    <p className="history">{fullText}</p>
                </>
            )}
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
        </>
    )
}
export default ProfileHeader;