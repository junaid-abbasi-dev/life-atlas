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
                  contentStyle={{ background: "#F8F7F6", border: "1px solid #C1BEBC", borderRadius: 0 }}
                  labelStyle={{ color: "#070607" }}
                  itemStyle={{ color: "#13208B" }}
                  formatter={(value) => [value.toLocaleString(), "page views"]}
                />
                <YAxis
                  tick={{ fill: "#62615F", fontSize: narrow ? 11 : 12 }}
                  stroke="#C1BEBC"
                  width={narrow ? 40 : 56}
                  tickFormatter={(value) =>
                    narrow && value >= 1000
                      ? `${Math.round(value / 100) / 10}k`
                      : value
                  }
                  label={
                    narrow
                      ? undefined
                      : {
                          value: "views",
                          angle: -90,
                          position: "insideLeft",
                          fill: "#62615F",
                          fontSize: 12,
                        }
                  }
                />
                <Line dataKey="views" name="page views" stroke="#13208B" dot={false} />
            </LineChart>
            </ResponsiveContainer>
        </>
    )
}
export default PageViewsChart;