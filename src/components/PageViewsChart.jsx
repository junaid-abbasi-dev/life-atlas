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
                  tick={{ fill: "var(--muted)", fontSize: narrow ? 11 : 12 }}
                  stroke="transparent"
                />
                <Tooltip
                  contentStyle={{ background: "var(--raised)", border: "none", borderRadius: 12, boxShadow: "var(--shadow)" }}
                  labelStyle={{ color: "var(--ink)" }}
                  itemStyle={{ color: "var(--red)" }}
                  formatter={(value) => [value.toLocaleString(), "page views"]}
                />
                <YAxis
                  tick={{ fill: "var(--muted)", fontSize: narrow ? 11 : 12 }}
                  stroke="transparent"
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
                          fill: "var(--muted)",
                          fontSize: 12,
                        }
                  }
                />
                <Line dataKey="views" name="page views" stroke="var(--red)" dot={false} />
            </LineChart>
            </ResponsiveContainer>
        </>
    )
}
export default PageViewsChart;