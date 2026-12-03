import { useState } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts"

function PageViewsChart({ points }) {
    const [range, setRange] = useState(30)
    const shown = range === 30 ? points.slice(-30) : points
    if (points.length === 0) {
        return null;
    }
    return (
        <>
            <h3>Interest over time</h3>
            <button
            className="range-button"
            aria-pressed={range === 30}
            onClick={() => setRange(30)}
            >30 days</button>
            <button
            className="range-button"
            aria-pressed={range === 90}
            onClick={() => setRange(90)}
            >90 days</button>
            <ResponsiveContainer width="100%" height={240}>
            <LineChart data={shown}>
                <XAxis dataKey="date" interval="preserveStartEnd" tick={{ fill: "#C9D5DB" }} stroke="#C9D5DB" />
                <Tooltip
                  contentStyle={{ background: "#0e171e", border: "1px solid #2a3a46", borderRadius: 12 }}
                  labelStyle={{ color: "#f2f5f6" }}
                  itemStyle={{ color: "#CF0000" }}
                />
                <YAxis tick={{ fill: "#C9D5DB" }} stroke="#C9D5DB" />
                <Line dataKey="views" stroke="#CF0000" dot={false} />
            </LineChart>
            </ResponsiveContainer>
        </>
    )
}
export default PageViewsChart;