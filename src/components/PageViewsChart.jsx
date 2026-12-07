import { useState, useEffect } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts"

function shortDate(value) {
    const [year, month, day] = value.split("-")
    return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
        .toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
}

function PageViewsChart({ points }) {
    const [range, setRange] = useState(30)
    const [narrow, setNarrow] = useState(false)
    const shown = range === 30 ? points.slice(-30) : points

    useEffect(() => {
        const media = window.matchMedia("(max-width: 640px)")
        const update = () => setNarrow(media.matches)
        update()
        media.addEventListener("change", update)
        return () => media.removeEventListener("change", update)
    }, [])
    if (points.length === 0) {
        return null;
    }
    return (
        <>
            <h3>Wikipedia page views</h3>
            <p className="chart-note">Daily views of this article on English Wikipedia</p>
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
                <XAxis
                  dataKey="date"
                  interval="preserveStartEnd"
                  minTickGap={24}
                  tickFormatter={narrow ? shortDate : undefined}
                  tick={{ fill: "#62615F", fontSize: narrow ? 11 : 12 }}
                  stroke="#C1BEBC"
                />
                <Tooltip
<<<<<<< HEAD
                  contentStyle={{ background: "#F8F7F6", border: "1px solid #C1BEBC", borderRadius: 0 }}
                  labelStyle={{ color: "#070607" }}
                  itemStyle={{ color: "#13208B" }}
                />
                <YAxis tick={{ fill: "#62615F" }} stroke="#C1BEBC" />
                <Line dataKey="views" stroke="#13208B" dot={false} />
=======
                  contentStyle={{ background: "#0e171e", border: "1px solid #2a3a46", borderRadius: 12 }}
                  labelStyle={{ color: "#f2f5f6" }}
                  itemStyle={{ color: "#CF0000" }}
                  formatter={(value) => [value.toLocaleString(), "page views"]}
                />
                <YAxis
                  tick={{ fill: "#C9D5DB" }}
                  stroke="#C9D5DB"
                  width={56}
                  label={{
                    value: "views",
                    angle: -90,
                    position: "insideLeft",
                    fill: "#8aa0ad",
                    fontSize: 12,
                  }}
                />
                <Line dataKey="views" name="page views" stroke="#CF0000" dot={false} />
>>>>>>> 0ad81da1031a8eb6f7e9f21a5d99698787bfb24a
            </LineChart>
            </ResponsiveContainer>
        </>
    )
}
export default PageViewsChart;