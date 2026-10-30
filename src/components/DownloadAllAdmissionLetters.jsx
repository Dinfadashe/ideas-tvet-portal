// src/components/DownloadAllAdmissionLetters.jsx
// One button: builds every student's admission letter and saves them as ONE PDF (one letter per page).
import { useState } from 'react'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import { Download } from 'lucide-react'

const DETAILS = [
  ['Training Venue', 'The Innovation Lab, Plateau State Polytechnic, Jos Campus ICT Centre'],
  ['Duration', '15th June 2026 \u2014 15th December 2026'],
  ['Sector', 'Information & Communication Technology (ICT)'],
  ['Sponsorship', '100% Funded \u2014 No fees required from participant'],
  ['Implementing Partner', 'Web3.0 Alliance Limited'],
]

const EXPECTATIONS = [
  'Attend all training sessions and activities (minimum 65% monthly attendance)',
  'Participate actively in class discussions and practical exercises',
  "Adhere to the Training Service Provider's rules and regulations",
  'Complete your internship logbook daily through the student portal',
]

function esc(v) {
  return String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
}

function fmtDate(d) {
  return new Date(d || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = src
    s.onload = resolve
    s.onerror = () => reject(new Error('Could not load ' + src))
    document.head.appendChild(s)
  })
}

async function ensureLibs() {
  if (!window.html2canvas) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js')
  if (!window.jspdf) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
}

// Reads the partner-logos strip already embedded in AdmissionLetterDownload.jsx
async function getLogosDataUri() {
  try {
    const mod = await import('./AdmissionLetterDownload.jsx?raw')
    const m = (mod.default || '').match(/data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]{500,}/)
    return m ? m[0] : ''
  } catch {
    return ''
  }
}

function letterHtml(s, logos) {
  const ref = `${esc(s.id_number)}/ADM/2026`
  const date = fmtDate(s.created_at)

  const detailRows = DETAILS.map(([l, v], i) => `
    <tr style="background:${i % 2 === 0 ? '#f8fafc' : '#fff'};">
      <td style="width:180px;padding:8px 16px;font-size:11px;color:#64748b;font-weight:700;border-right:1px solid #e2e8f0;">${l}</td>
      <td style="padding:8px 16px;font-size:11px;color:#1e293b;">${esc(v)}</td>
    </tr>`).join('')

  const expectRows = EXPECTATIONS.map(e => `
    <div style="display:flex;gap:8px;margin-bottom:6px;">
      <div style="width:6px;height:6px;background:#2db84b;border-radius:50%;margin-top:5px;flex-shrink:0;"></div>
      <span style="font-size:12px;color:#334155;line-height:1.7;">${esc(e)}</span>
    </div>`).join('')

  return `
  <div style="width:794px;min-height:1123px;background:#ffffff;font-family:Arial,sans-serif;border:1px solid #c8d3e0;display:flex;flex-direction:column;box-sizing:border-box;">
    <div style="background:#0a1628;padding:8px 32px;text-align:center;">
      <div style="color:rgba(255,255,255,0.45);font-size:10px;letter-spacing:2px;">Federal Republic of Nigeria | Federal Ministry of Education | IDEAS-TVET Initiative</div>
    </div>
    <div style="height:4px;background:linear-gradient(90deg,#0a1628,#f5a623 40%,#2db84b 70%,#0a1628);"></div>
    ${logos ? `<div style="padding:16px 24px;text-align:center;border-bottom:1px solid #e2e8f0;"><img src="${logos}" alt="Partner Logos" style="max-width:560px;width:100%;height:auto;" /></div>` : ''}
    <div style="background:#0a1628;padding:14px 32px;text-align:center;">
      <div style="color:#f5a623;font-size:13px;font-weight:700;letter-spacing:3px;">ADMISSION LETTER</div>
      <div style="color:rgba(255,255,255,0.55);font-size:10px;margin-top:3px;">Computer Hardware &amp; Cellphone Repairs Training Programme</div>
    </div>
    <div style="height:3px;background:#2db84b;"></div>

    <div style="padding:28px 40px 24px;flex:1;">
      <div style="display:flex;justify-content:space-between;margin-bottom:20px;font-size:12px;color:#475569;">
        <span><strong>Ref:</strong> ${ref}</span>
        <span><strong>Date:</strong> ${esc(date)}</span>
      </div>
      <div style="margin-bottom:16px;">
        <span style="background:#0a1628;color:#f5a623;font-size:12px;font-weight:700;padding:5px 14px;border-radius:4px;letter-spacing:1px;">TRAINEE ID: ${esc(s.id_number)}</span>
      </div>
      <p style="font-size:13px;color:#1e293b;margin:0 0 4px;">Dear <strong>${esc(s.full_name)}</strong>,</p>
      <p style="font-size:14px;font-weight:700;color:#0a1628;margin:0 0 16px;text-decoration:underline;">ADMISSION INTO THE IDEAS-TVET SKILLS TRAINING PROGRAMME</p>
      <p style="font-size:13px;color:#334155;line-height:1.8;margin:0 0 12px;">
        We are pleased to inform you that you have been selected to participate in the short-term Technical and Vocational Education and Training (TVET) Programme, sponsored by the <strong>IDEAS Project</strong> under the Federal Ministry of Education, with funding support from <strong>The World Bank</strong>.
      </p>
      <p style="font-size:13px;color:#334155;line-height:1.8;margin:0 0 16px;">
        This programme aims to equip you with relevant skills and competencies in <strong>Computer Hardware and Cellphone Repairs</strong> under the ICT sector.
      </p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;border:1px solid #c8d3e0;">
        <thead><tr><td colspan="2" style="background:#0a1628;padding:8px 16px;"><span style="color:#f5a623;font-size:11px;font-weight:700;letter-spacing:2px;">PROGRAMME DETAILS</span></td></tr></thead>
        <tbody>${detailRows}</tbody>
      </table>
      <p style="font-size:12px;font-weight:700;color:#0a1628;margin:0 0 8px;">As a participant, you are expected to:</p>
      ${expectRows}
      <p style="font-size:13px;color:#334155;line-height:1.8;margin:16px 0;">
        The IDEAS Project will cover tuition and stipends for transportation. Kindly confirm your acceptance of this admission with an acceptance letter through your student portal.
      </p>
      <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:24px;">
        <div>
          <p style="font-size:13px;color:#334155;margin:0 0 24px;">Kind regards,</p>
          <div style="width:160px;border-bottom:1.5px solid #0a1628;margin-bottom:6px;"></div>
          <p style="font-size:12px;font-weight:700;color:#0a1628;margin:0;">Programme Manager</p>
          <p style="font-size:11px;color:#64748b;margin:2px 0 0;">Web3.0 Alliance Limited<br/>IDEAS-TVET Initiative \u2014 Plateau State</p>
        </div>
        <div style="border:1px dashed #c8d3e0;border-radius:6px;padding:10px 16px;text-align:center;">
          <div style="font-size:8px;color:#94a3b8;margin-bottom:4px;letter-spacing:1px;">OFFICIAL STAMP</div>
          <div style="width:70px;height:70px;border:2px solid #0a1628;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto;">
            <div style="text-align:center;">
              <div style="font-size:7px;font-weight:700;color:#0a1628;">WEB3.0</div>
              <div style="font-size:6px;color:#2db84b;">ALLIANCE</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div style="height:3px;background:#2db84b;"></div>
    <div style="background:#0a1628;padding:14px 32px;text-align:center;">
      <div style="color:rgba(255,255,255,0.45);font-size:10px;line-height:1.8;">
        Web3.0 Alliance Limited | 131 Angwan Dabba Bukuru, Jos, Plateau State<br/>
        official@theweb3alliance.org | theweb3alliance.org<br/>
        <span style="color:rgba(255,255,255,0.25);font-size:9px;">Contract: IDEAS-TVET2/NPCU/PLATEAU/05.26/304 | Funded by The World Bank (IDA: 166239)</span>
      </div>
    </div>
  </div>`
}

export default function DownloadAllAdmissionLetters() {
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(0)
  const [total, setTotal] = useState(0)

  async function generate() {
    setBusy(true)
    setDone(0)
    setTotal(0)
    let host
    try {
      const { data: students, error } = await supabase
        .from('profiles')
        .select('id_number, full_name, created_at')
        .eq('role', 'student')
        .neq('email', 'dashedinfa@gmail.com')
        .not('id_number', 'is', null)
        .order('id_number')
      if (error) throw error
      if (!students?.length) throw new Error('No students found')
      setTotal(students.length)

      await ensureLibs()
      const logos = await getLogosDataUri()

      const { jsPDF } = window.jspdf
      const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
      const pageW = pdf.internal.pageSize.getWidth()
      const pageH = pdf.internal.pageSize.getHeight()

      host = document.createElement('div')
      host.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#fff;'
      document.body.appendChild(host)

      for (let i = 0; i < students.length; i++) {
        host.innerHTML = letterHtml(students[i], logos)
        const el = host.firstElementChild
        await Promise.all([...el.querySelectorAll('img')].map(img => (img.decode ? img.decode().catch(() => {}) : null)))

        const canvas = await window.html2canvas(el, {
          scale: 1.5,
          backgroundColor: '#ffffff',
          useCORS: true,
          width: 794,
          windowWidth: 794,
        })

        const ratio = Math.min(pageW / canvas.width, pageH / canvas.height)
        const w = canvas.width * ratio
        const h = canvas.height * ratio
        if (i > 0) pdf.addPage()
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.85), 'JPEG', (pageW - w) / 2, 0, w, h)

        setDone(i + 1)
        await new Promise(r => setTimeout(r, 0)) // let the progress text repaint
      }

      pdf.save('IDEAS_TVET_All_Admission_Letters.pdf')
      toast.success(`${students.length} admission letters saved in one PDF`)
    } catch (err) {
      console.error(err)
      toast.error('Could not generate PDF: ' + err.message)
    } finally {
      if (host) host.remove()
      setBusy(false)
    }
  }

  return (
    <button
      onClick={generate}
      disabled={busy}
      style={{
        background: busy ? '#64748b' : '#0f766e', color: 'white', border: 'none', borderRadius: 12,
        padding: '16px 20px', cursor: busy ? 'not-allowed' : 'pointer', textAlign: 'left',
        transition: 'transform 0.15s, box-shadow 0.15s', display: 'flex',
        justifyContent: 'space-between', alignItems: 'center', opacity: busy ? 0.85 : 1,
      }}
      onMouseEnter={e => { if (!busy) { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.15)' } }}
      onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '' }}
    >
      <div>
        <div style={{ fontFamily: 'Syne', fontWeight: 700, fontSize: 14, marginBottom: 2 }}>
          {busy ? `Generating ${done}/${total || '...'}` : 'Download Admission Letters'}
        </div>
        <div style={{ fontSize: 12, opacity: 0.75 }}>
          {busy ? 'Please keep this tab open' : 'All trainees in one PDF'}
        </div>
      </div>
      {busy
        ? <div style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: 'white', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
        : <Download size={16} style={{ opacity: 0.7 }} />
      }
    </button>
  )
}
