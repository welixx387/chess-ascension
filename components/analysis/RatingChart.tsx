"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ratingSeries } from "@/lib/platforms";

const number = Intl.NumberFormat("ru-RU");

export default function RatingChart({graph}:{graph:ReturnType<typeof ratingSeries>}) {
  return <ResponsiveContainer width="100%" height={176} initialDimension={{width:460,height:176}}>
    <LineChart data={graph} margin={{top:10,right:10,bottom:0,left:0}}>
      <CartesianGrid vertical={false} stroke="#363636"/>
      <XAxis dataKey="index" tick={{fill:"#a6a6a6"}} tickFormatter={p => graph[Number(p)]?.date ?? ""} minTickGap={30}/>
      <YAxis width={47} domain={["dataMin - 10", "dataMax + 10"]} tick={{fill:"#a6a6a6"}}/>
      <Tooltip labelFormatter={p => graph[Number(p)]?.date ?? ""} formatter={v => [typeof v === "number" ? number.format(v) : "—","Рейтинг"]} contentStyle={{background:"#242424",border:"1px solid #626262"}}/>
      <Line type="linear" dataKey="rating" stroke="#f0f0f0" strokeWidth={2} dot={graph.length < 10} activeDot={{r:5}} isAnimationActive={false}/>
    </LineChart>
  </ResponsiveContainer>;
}
