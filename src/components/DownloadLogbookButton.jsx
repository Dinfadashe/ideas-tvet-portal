// src/components/DownloadLogbookButton.jsx
import { useState } from 'react'
import toast from 'react-hot-toast'
import { supabase } from '../lib/supabase'
import { buildLogbookPdf, loadImageData, isPdfUrl, clean } from '../utils/buildLogbookPdf'

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve()
    const s = document.createElement('script')
    s.src = src
    s.onload = resolve
    s.onerror = () => reject(new Error('Could not load ' + src))
    document.head.appendChild(s)
  })
}

export async function getJsPDF() {
  if (!window.jspdf) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
  return window.jspdf.jsPDF
}

// Fetches everything for one trainee and returns { doc, fileName }
export async function generateLogbookDoc(studentId, JsPDF) {
  const [{ data: student, error: e1 }, { data: entries, error: e2 }, { data: reviews }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', studentId).single(),
    supabase.from('logbook_entries').select('*').eq('student_id', studentId).order('entry_date', { ascending: true }),
    supabase.from('logbook_reviews').select('*').eq('trainee_id', studentId).order('month_number', { ascending: true }),
  ])
  if (e1 || !student) throw new Error(e1?.message || 'Trainee not found')
  if (e2) throw new Error(e2.message)

  let instructorName = ''
  if (student.instructor_id) {
    const { data: ins } = await supabase.from('profiles').select('full_name').eq('id', student.instructor_id).maybeSingle()
    instructorName = ins?.full_name || ''
  }

  const photoUrl = student.photo_url || student.avatar_url || student.passport_url
  const photo = await loadImageData(photoUrl)

  const diagrams = {}
  await Promise.all(
    (entries || [])
      .filter(e => e.diagram_url && !isPdfUrl(e.diagram_url))
      .map(async e => {
        const img = await loadImageData(e.diagram_url)
        if (img) diagrams[e.id] = img
      })
  )

  const doc = buildLogbookPdf(JsPDF, { student, instructorName, entries: entries || [], reviews: reviews || [], photo, diagrams })
  const safe = clean(student.full_name).replace(/[^A-Za-z0-9 _-]/g, '').trim().replace(/\s+/g, '_') || 'Trainee'
  return { doc, fileName: `Logbook_${student.id_number || 'ID'}_${safe}.pdf` }
}

export default function DownloadLogbookButton({ studentId, compact = false, label = 'Download Logbook (PDF)', style = {} }) {
  const [busy, setBusy] = useState(false)

  async function handle(ev) {
    ev?.stopPropagation?.()
    if (!studentId || busy) return
    setBusy(true)
    try {
      const JsPDF = await getJsPDF()
      const { doc, fileName } = await generateLogbookDoc(studentId, JsPDF)
      doc.save(fileName)
      toast.success('Logbook downloaded')
    } catch (err) {
      toast.error('Could not create PDF: ' + err.message)
    } finally {
      setBusy(false)
    }
  }

  const base = compact
    ? { padding: '4px 10px', fontSize: 11, borderRadius: 6 }
    : { padding: '9px 16px', fontSize: 13, borderRadius: 8 }

  return (
    <button
      type="button"
      onClick={handle}
      disabled={busy}
      title="Download logbook as PDF"
      style={{
        ...base,
        background: busy ? '#94a3b8' : '#1a7a3c',
        color: '#fff',
        fontWeight: 700,
        border: 'none',
        cursor: busy ? 'wait' : 'pointer',
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {busy ? '⏳ Preparing...' : compact ? '⬇ PDF' : `⬇ ${label}`}
    </button>
  )
}
