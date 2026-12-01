import QuickFacts from "./QuickFacts";
import PageViewsChart from "./PageViewsChart";

function ProfileHeader({ title, description, summary, imageUrl, fullText, born, died, occupations, nationalities, pageviews }) {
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
        </>
    )
}
export default ProfileHeader;