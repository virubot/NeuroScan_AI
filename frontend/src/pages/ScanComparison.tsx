import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import type { MriCompareResponse, MriScan } from '@/types'
import { ResearchDisclaimer } from '@/components/common/ResearchDisclaimer'

export function ScanComparison() {
  const [scanIds, setScanIds] = useState<string[]>([])
  const [scans, setScans] = useState<MriScan[]>([])
  const [comparison, setComparison] = useState<MriCompareResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [comparing, setComparing] = useState(false)

  useEffect(() => {
    api.listScans().then((list) => {
      setScans(list)
      if (list.length >= 2) setScanIds([list[0].id, list[1].id])
      setLoading(false)
    }).catch(() => {
      setLoading(false)
    })
  }, [])

  const handleSelect = (scanId: string) => {
    setScanIds(prev => {
      if (prev.includes(scanId)) return prev.filter(id => id !== scanId)
      if (prev.length >= 2 && !prev.includes(scanId)) return prev
      return [...prev, scanId]
    })
  }

  const handleCompare = useCallback(async () => {
    if (scanIds.length < 2) return
    setComparing(true)
    try {
      const result = await api.compareScans(scanIds)
      setComparison(result)
    } catch (err: any) {
    } finally {
      setComparing(false)
    }
  }, [scanIds])

  if (loading) {
    return <div className="flex py-24 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
  }

  if (scanIds.length < 2) {
    return (
      <div className="space-y-6">
        <ResearchDisclaimer compact text="Select at least 2 MRI scans to enable side-by-side comparison." />
        <Card className="border-border shadow-subtle rounded-2xl">
          <CardHeader className="p-6 pb-3">
            <CardTitle className="flex items-center gap-2"><Loader2 className="h-4 w-4 text-primary" /> Scan Selection</CardTitle>
            <CardDescription>Select at least 2 MRI scans from your history to compare predictions and confidence scores.</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <p className="text-sm text-[#26364B] mb-4">Your scans will be ordered by date (oldest to newest) for longitudinal tracking.</p>
            <div className="space-y-4">
              {scans.map((scan) => (
                <div
                  key={scan.id}
                  className="p-4 rounded-lg border border-[#E1E7EF] bg-[#F8FAFD] hover:border-[#2463B9] transition-colors cursor-pointer"
                  onClick={() => handleSelect(scan.id)}
                  style={{ fontWeight: scanIds.includes(scan.id) ? 'bold' : 'normal' }}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-[#26364B]">{scan.file_name}</span>
                    <span className="text-xs text-[#718096]">{new Date(scan.created_at).toLocaleDateString()}</span>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleSelect(scan.id)}>
                    {scanIds.includes(scan.id) ? 'Deselect' : 'Select'}
                  </Button>
                </div>
              ))}
              </div>
            {scans.length === 0 && <p className="text-sm text-[#718096]">No scans found. Upload an MRI scan first.</p>}
            {scans.length > 0 && <p className="text-xs text-[#718096]">{scanIds.length}/2 scans selected for comparison</p>}
          </CardContent>
          <CardFooter className="border-t border-border pt-4 p-3 text-xs text-[#718096]">
            <Button
              variant="default"
              disabled={scanIds.length < 2 || comparing}
              onClick={handleCompare}
            >
              {comparing ? 'Comparing...' : 'Compare Scans'}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setScanIds([])}>Clear</Button>
          </CardFooter>
        </Card>
      </div>
    )
  }

  // Show comparison results
  const comparedScans = useMemo<MriScan[]>(
    () => scans.filter((s) => scanIds.includes(s.id)),
    [scans, scanIds],
  )

  return (
    <div className="space-y-6">
      <ResearchDisclaimer compact text="Side-by-side historical MRI comparison is for informational tracking only." />
      {comparison ? (
        <div className="space-y-4">
          <Card className="border-border shadow-subtle rounded-2xl">
            <CardHeader className="p-4 pb-3">
              <CardTitle>Comparison Summary</CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <p className="text-sm text-[#26364B]">
                Compared {comparison.scans.length} scan(s), ordered by date (oldest to newest).
              </p>
              <div className="mt-4 space-y-3">
                {comparison.scans.map((scan) => (
                  <div key={scan.id} className="p-3 rounded-lg border border-[#E1E7EF] bg-[#F8FAFD]">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-[#1E293B]">{scan.file_name}</span>
                      <span className="text-xs text-[#64748B]">{new Date(scan.created_at).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#26364B]">
                        {scan.prediction?.predicted_class ?? 'No prediction'}
                      </span>
                      {scan.prediction?.confidence != null && (
                        <span className="text-[#64748B]">
                          ({(scan.prediction.confidence * 100).toFixed(1)}%)
                        </span>
                      )}
                      <span className="text-xs font-medium">
                        {scan.status === 'completed' ? 'Completed' : scan.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-[#64748B] italic">
                {comparison.comparison_note}
              </p>
            </CardContent>
          </Card>
          <button
            type="button"
            onClick={() => setComparison(null)}
            className="text-xs text-[#2563EB] hover:underline"
          >
            Compare different scans
          </button>
        </div>
      ) : (
        <Card className="border-border shadow-subtle rounded-2xl">
          <CardHeader className="p-4 pb-3">
            <CardTitle>Comparison Summary</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <p>Select at least 2 scans and click Compare to view results.</p>
            {comparedScans.length > 0 && (
              <div className="mt-4 space-y-2">
                {comparedScans.map((scan) => (
                  <div key={scan.id} className="mb-2">
                    <p>{scan.file_name}: {scan.prediction?.predicted_class || 'Unavailable'}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}