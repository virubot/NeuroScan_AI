import { useState } from 'react'
import { ChevronDown, Mail, FileImage, BookOpen, CheckCircle2, X } from 'lucide-react'
import { FAQ_ITEMS } from '@/data/demoData'
import { cn } from '@/lib/utils'

export function AlzheimersInfo() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const [contactOpen, setContactOpen] = useState(false)
  const [messageSent, setMessageSent] = useState(false)
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')

  const handleSubmitContact = (e: React.FormEvent) => {
    e.preventDefault()
    setMessageSent(true)
    setTimeout(() => {
      setContactOpen(false)
      setMessageSent(false)
      setSubject('')
      setMessage('')
    }, 1500)
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#14243D] tracking-tight">Help &amp; Support</h1>
        <p className="text-sm text-[#718096] mt-0.5">
          Get help, review MRI format guidance, and learn more about NeuroScan AI
        </p>
      </div>

      {/* Top Row: FAQ Accordion + Contact Support Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* FAQ Accordion */}
        <div className="lg:col-span-8 rounded-2xl bg-white border border-[#E1E7EF] shadow-subtle divide-y divide-[#E1E7EF]">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx
            return (
              <div key={item.q} className="px-5 py-4">
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 text-left"
                >
                  <span className="text-sm sm:text-base font-semibold text-[#26364B]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 text-[#718096] shrink-0 transition-transform duration-200',
                      isOpen && 'rotate-180 text-[#2463B9]',
                    )}
                  />
                </button>
                {isOpen && (
                  <p className="mt-3 text-sm text-[#4A5B73] leading-relaxed">{item.a}</p>
                )}
              </div>
            )
          })}
        </div>

        {/* Contact Support Card */}
        <div className="lg:col-span-4 rounded-2xl bg-white border border-[#E1E7EF] p-6 shadow-subtle text-center flex flex-col items-center">
          <div className="h-14 w-14 rounded-2xl bg-[#EBF2FC] text-[#2463B9] flex items-center justify-center mb-4">
            <Mail className="h-7 w-7" />
          </div>
          <h2 className="text-base font-bold text-[#26364B]">Contact Support</h2>
          <p className="text-sm font-medium text-[#2463B9] mt-1">support@neuroscan.ai</p>
          <p className="text-xs text-[#718096] mt-1">We&apos;re here to help!</p>

          <button
            type="button"
            onClick={() => setContactOpen(true)}
            className="mt-5 w-full rounded-xl border border-[#C5D8F5] bg-[#EBF2FC] hover:bg-[#DCE9FA] text-[#2463B9] text-sm font-semibold py-2.5 transition-colors"
          >
            Contact Us
          </button>
        </div>
      </div>

      {/* Bottom Row: MRI Format Guidance & Usage Instructions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-[#E1E7EF] p-6 shadow-subtle space-y-3">
          <div className="flex items-center gap-2">
            <FileImage className="h-5 w-5 text-[#2463B9]" />
            <h2 className="text-base font-semibold text-[#26364B]">MRI Format Guidance</h2>
          </div>
          <ul className="space-y-2 text-sm text-[#4A5B73] list-disc pl-5">
            <li>
              <strong>JPG / PNG:</strong> Standard 2D axial or sagittal brain MRI slices for instant
              browser preview.
            </li>
            <li>
              <strong>DICOM (.dcm):</strong> Accepted in the upload dropzone for workflow testing;
              full slice parsing will activate once the FastAPI backend is connected.
            </li>
            <li>
              <strong>Recommended Orientation:</strong> Axial T1-weighted slices centered on the
              hippocampal and ventricular plane.
            </li>
          </ul>
        </div>

        <div className="rounded-2xl bg-white border border-[#E1E7EF] p-6 shadow-subtle space-y-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#159B83]" />
            <h2 className="text-base font-semibold text-[#26364B]">
              Application Usage Instructions
            </h2>
          </div>
          <ol className="space-y-2 text-sm text-[#4A5B73] list-decimal pl-5">
            <li>
              Upload an MRI image or pick a sample slice on <strong>Dashboard</strong> or{' '}
              <strong>MRI Analysis</strong>.
            </li>
            <li>
              Inspect four-class demo probabilities in <strong>Prediction Results</strong> and
              interactive tilt/heatmap in <strong>3D Brain Viewer</strong>.
            </li>
            <li>
              Complete the <strong>Cognitive Assessment</strong> questionnaire and export a summary
              from <strong>Reports</strong>.
            </li>
          </ol>
        </div>
      </div>

      {/* Contact Us Modal */}
      {contactOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E1E7EF] p-6 shadow-elevated space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#14243D]">Send Support Message (Demo)</h3>
              <button
                type="button"
                onClick={() => setContactOpen(false)}
                className="rounded-lg p-1 text-[#718096] hover:bg-[#F4F7FB]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {messageSent ? (
              <div className="py-6 text-center space-y-2">
                <CheckCircle2 className="h-10 w-10 text-[#159B83] mx-auto" />
                <p className="text-sm font-semibold text-[#26364B]">
                  Support request recorded (Demo Mode)
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitContact} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#26364B] mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g., Question about MRI upload formats"
                    className="w-full h-9 rounded-lg border border-[#E1E7EF] px-3 text-sm text-[#26364B] focus:outline-none focus:border-[#2463B9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#26364B] mb-1">
                    Message
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your question..."
                    className="w-full rounded-lg border border-[#E1E7EF] p-3 text-sm text-[#26364B] focus:outline-none focus:border-[#2463B9]"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setContactOpen(false)}
                    className="rounded-lg border border-[#E1E7EF] px-4 py-2 text-xs font-semibold text-[#26364B] hover:bg-[#F4F7FB]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#2463B9] hover:bg-[#1E549E] text-white px-4 py-2 text-xs font-semibold"
                  >
                    Send Message
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
