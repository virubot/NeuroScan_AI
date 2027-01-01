import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts'

interface ProbabilityChartProps {
  probabilities: Record<string, number>
  highlightClass?: string | null
  height?: number
}

export function ProbabilityChart({ probabilities, highlightClass, height = 180 }: ProbabilityChartProps) {
  const data = Object.entries(probabilities).map(([name, val]) => ({
    name: name.replace(' dementia', ''),
    fullName: name,
    pct: Math.round(val * 1000) / 10,
    isTop: highlightClass ? name === highlightClass : false,
  }))

  if (data.length === 0) return null

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 28, left: 10, bottom: 4 }}>
          <XAxis type="number" domain={[0, 100]} unit="%" fontSize={11} stroke="hsl(var(--muted-foreground))" tickLine={false} />
          <YAxis type="category" dataKey="name" width={108} fontSize={11} stroke="hsl(var(--foreground))" tickLine={false} axisLine={false} />
          <Tooltip
            formatter={(value: any) => [`${value}%`, 'Model Score']}
            contentStyle={{
              backgroundColor: 'hsl(var(--card))',
              border: '1px solid hsl(var(--border))',
              borderRadius: '10px',
              fontSize: '12px',
            }}
          />
          <Bar dataKey="pct" radius={[0, 6, 6, 0]} barSize={18}>
            {data.map((entry) => (
              <Cell
                key={entry.fullName}
                fill={entry.isTop ? 'hsl(var(--primary))' : 'hsl(var(--teal) / 0.65)'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
