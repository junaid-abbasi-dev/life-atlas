import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts"

function PageViewsChart({ points }) {
    
    if (points.length === 0) {
        return null;
    }
    return (
        <>
            <ResponsiveContainer width="100%" height={240}>
            <LineChart data={points}>
                <XAxis dataKey="date" interval="preserveStartEnd" />
                <YAxis />
                <Tooltip />
                <Line dataKey="views" stroke="#1F5C7A" dot={false} />
            </LineChart>
            </ResponsiveContainer>
        </>
    )
}
export default PageViewsChart;