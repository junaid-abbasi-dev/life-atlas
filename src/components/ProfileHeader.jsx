
function ProfileHeader({ title, description, summary, imageUrl }) {
    return (
        <>
            {imageUrl && <img src={imageUrl} alt={title}/>}
            <h2>{title}</h2>
            <p>{description}</p>
            <p>{summary}</p>
        </>
    )
}
export default ProfileHeader;