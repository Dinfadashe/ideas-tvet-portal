// src/utils/buildLogbookPdf.js
// Builds one trainee's logbook as a PDF. Pure layout code: the jsPDF constructor and all data are passed in.

const PAGE_W = 595.28
const PAGE_H = 841.89
const M = 40
const CW = PAGE_W - M * 2
const FOOTER_H = 46
const MONTHS = ['September 2026', 'October 2026', 'November 2026']

const COLOR = {
  dark: [10, 46, 20],
  green: [26, 122, 60],
  gold: [200, 168, 42],
  lgreen: [240, 253, 244],
  text: [10, 22, 40],
  mid: [51, 65, 85],
  light: [100, 116, 139],
  border: [226, 232, 240],
  bg: [248, 250, 252],
  white: [255, 255, 255],
  amber: [180, 83, 9],
  red: [220, 38, 38],
}

// Standard PDF fonts only cover Latin-1, so tidy typographic characters and drop anything else (emoji etc.)
export function clean(v) {
  if (v === null || v === undefined) return ''
  return String(v)
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”‟]/g, '"')
    .replace(/[–—−]/g, '-')
    .replace(/…/g, '...')
    .replace(/[•·]/g, '-')
    .replace(/ /g, ' ')
    .replace(/\t/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/[^\n\x20-\x7E¡-ÿ]/g, '')
    .trim()
}

function parseDate(s) {
  if (!s) return null
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}
const fmtLong = s => parseDate(s)?.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) || ''
const fmtShort = s => parseDate(s)?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) || ''

function fit(w, h, maxW, maxH) {
  const r = Math.min(maxW / w, maxH / h)
  return { w: w * r, h: h * r }
}

function scoreColor(s) {
  if (s >= 8) return COLOR.green
  if (s >= 5) return COLOR.amber
  return COLOR.red
}

function scoreLabel(s) {
  if (s >= 9) return 'Excellent'
  if (s >= 7) return 'Good'
  if (s >= 5) return 'Average'
  if (s >= 3) return 'Below average'
  return 'Poor'
}

const isPdfUrl = u => String(u || '').toLowerCase().split('?')[0].endsWith('.pdf')

export function buildLogbookPdf(JsPDF, data) {
  const { student, instructorName, entries = [], reviews = [], photo = null, diagrams = {} } = data
  const doc = new JsPDF({ unit: 'pt', format: 'a4', compress: true })
  const st = { y: 0 }

  const name = clean(student.full_name) || 'Trainee'
  const idNumber = clean(student.id_number)

  doc.setProperties({ title: `Logbook - ${name}`, author: 'Web3.0 Alliance Limited' })

  const setFill = c => doc.setFillColor(c[0], c[1], c[2])
  const setDraw = c => doc.setDrawColor(c[0], c[1], c[2])
  function font(style = 'normal', size = 10, color = COLOR.text) {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(color[0], color[1], color[2])
  }

  // Shrinks text until it fits one line, then truncates as a last resort
  function fitText(str, x, baseline, maxW, style, size, minSize, color) {
    let t = clean(str).replace(/\n/g, ' ') || '-'
    let s = size
    font(style, s, color)
    while (doc.getTextWidth(t) > maxW && s > minSize) {
      s -= 0.5
      font(style, s, color)
    }
    if (doc.getTextWidth(t) > maxW) {
      while (t.length > 4 && doc.getTextWidth(t + '...') > maxW) t = t.slice(0, -1)
      t += '...'
    }
    doc.text(t, x, baseline)
  }

  function runningHeader() {
    setFill(COLOR.dark)
    doc.rect(0, 0, PAGE_W, 28, 'F')
    setFill(COLOR.gold)
    doc.rect(0, 28, PAGE_W, 2, 'F')
    font('bold', 9, COLOR.white)
    doc.text('IDEAS-TVET TRAINEE LOGBOOK', M, 18)
    font('normal', 8, COLOR.gold)
    doc.text(`${name}  |  ${idNumber}`, PAGE_W - M, 18, { align: 'right' })
    return 46
  }

  function newPage() {
    doc.addPage()
    st.y = runningHeader()
  }

  function ensure(h) {
    if (st.y + h > PAGE_H - FOOTER_H) newPage()
  }

  // Writes wrapped text line by line so long entries flow across pages
  function para(str, x, w, { style = 'normal', size = 9.5, color = COLOR.mid, lh } = {}) {
    const text = clean(str)
    if (!text) return
    const line = lh || size * 1.4
    font(style, size, color)
    const lines = doc.splitTextToSize(text, w)
    for (const l of lines) {
      ensure(line)
      font(style, size, color)
      doc.text(l, x, st.y + size)
      st.y += line
    }
  }

  function sectionBar(title) {
    ensure(48)
    setFill(COLOR.lgreen)
    doc.rect(M, st.y, CW, 20, 'F')
    setDraw(COLOR.green)
    doc.setLineWidth(0.8)
    doc.line(M, st.y + 20, M + CW, st.y + 20)
    font('bold', 8.5, COLOR.green)
    doc.text(title.toUpperCase(), M + 8, st.y + 13.5)
    st.y += 30
  }

  // ---------- derived numbers ----------
  const hasContent = e =>
    !!(clean(e.activities_performed) || clean(e.skills_acquired) || clean(e.challenges) || clean(e.supervisor_comment) || e.diagram_url)
  const total = entries.length
  const filled = entries.filter(e => clean(e.activities_performed)).length
  const pct = total ? Math.round((filled / total) * 100) : 0
  const scores = reviews.map(r => Number(r.score)).filter(n => !Number.isNaN(n))
  const avg = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null

  // ---------- page 1 title ----------
  function titleBlock() {
    setFill(COLOR.dark)
    doc.rect(0, 0, PAGE_W, 92, 'F')
    setFill(COLOR.gold)
    doc.rect(0, 0, PAGE_W, 3, 'F')
    doc.rect(0, 92, PAGE_W, 3, 'F')
    font('bold', 20, COLOR.white)
    doc.text('IDEAS-TVET PROGRAMME', PAGE_W / 2, 38, { align: 'center' })
    font('normal', 11, COLOR.gold)
    doc.text('Trainee Internship Logbook Record', PAGE_W / 2, 56, { align: 'center' })
    font('normal', 8, [203, 213, 225])
    doc.text('World Bank Funded Initiative  |  IDA Credit P166239  |  Web3.0 Alliance Limited  |  Jos, Plateau State', PAGE_W / 2, 74, { align: 'center' })
    st.y = 112
  }

  function profileCard() {
    const h = 116
    const y0 = st.y
    setFill(COLOR.white)
    setDraw(COLOR.border)
    doc.setLineWidth(0.8)
    doc.roundedRect(M, y0, CW, h, 4, 4, 'FD')

    const px = M + 10
    const py = y0 + 10
    const pw = 78
    const ph = 96
    setFill(COLOR.bg)
    setDraw(COLOR.border)
    doc.rect(px, py, pw, ph, 'FD')
    if (photo) {
      const f = fit(photo.w, photo.h, pw, ph)
      doc.addImage(photo.data, 'JPEG', px + (pw - f.w) / 2, py + (ph - f.h) / 2, f.w, f.h)
    } else {
      font('normal', 7, COLOR.light)
      doc.text('NO PHOTO', px + pw / 2, py + ph / 2, { align: 'center' })
    }

    const x = px + pw + 14
    const w = CW - (x - M) - 10
    fitText(student.full_name, x, y0 + 26, w, 'bold', 15, 10, COLOR.text)

    // ID badge + status
    font('bold', 9, COLOR.gold)
    const bw = doc.getTextWidth(idNumber || '-') + 16
    setFill(COLOR.dark)
    doc.rect(x, y0 + 34, bw, 16, 'F')
    font('bold', 9, COLOR.gold)
    doc.text(idNumber || '-', x + 8, y0 + 45.5)
    const status = clean(student.status).toUpperCase()
    if (status) {
      font('bold', 8, COLOR.green)
      doc.text(status, x + bw + 10, y0 + 45.5)
    }

    const colW = w / 2
    const cells = [
      ['Phone', student.phone],
      ['Email', student.email],
      ['Gender', student.gender],
      ['State / LGA', [student.state_of_origin, student.lga].map(clean).filter(Boolean).join(' / ')],
      ['Instructor', instructorName || 'Not assigned'],
      ['Internship period', '22 Sep 2026 - 18 Dec 2026'],
    ]
    cells.forEach(([label, value], i) => {
      const cx = x + (i % 2) * colW
      const cy = y0 + 60 + Math.floor(i / 2) * 19
      font('bold', 6.5, COLOR.light)
      doc.text(label.toUpperCase(), cx, cy)
      fitText(value, cx, cy + 10, colW - 10, 'normal', 9.5, 7, COLOR.text)
    })

    st.y = y0 + h + 14
  }

  function statsRow() {
    const gap = 10
    const bw = (CW - gap * 2) / 3
    const h = 48
    const items = [
      [`${filled} / ${total}`, 'Entries filled', COLOR.green],
      [`${pct}%`, 'Logbook completion', pct >= 50 ? COLOR.green : COLOR.amber],
      [avg !== null ? `${avg} / 10` : '-', 'Average instructor score', avg !== null ? scoreColor(avg) : COLOR.light],
    ]
    items.forEach(([value, label, color], i) => {
      const bx = M + i * (bw + gap)
      setFill(COLOR.bg)
      setDraw(COLOR.border)
      doc.setLineWidth(0.8)
      doc.roundedRect(bx, st.y, bw, h, 4, 4, 'FD')
      font('bold', 16, color)
      doc.text(value, bx + bw / 2, st.y + 24, { align: 'center' })
      font('normal', 7.5, COLOR.light)
      doc.text(label.toUpperCase(), bx + bw / 2, st.y + 38, { align: 'center' })
    })
    st.y += h + 18
  }

  function reviewsTable() {
    sectionBar('Instructor assessment')
    const colM = 110
    const colS = 90
    const colC = CW - colM - colS

    ensure(18 + 30)
    setFill(COLOR.dark)
    doc.rect(M, st.y, CW, 18, 'F')
    font('bold', 7.5, COLOR.white)
    doc.text('MONTH', M + 8, st.y + 12)
    doc.text('SCORE', M + colM + 8, st.y + 12)
    doc.text('INSTRUCTOR COMMENT', M + colM + colS + 8, st.y + 12)
    st.y += 18

    const nums = [...new Set([1, 2, 3, ...reviews.map(r => Number(r.month_number))])].sort((a, b) => a - b)
    nums.forEach(n => {
      const r = reviews.find(x => Number(x.month_number) === n)
      const label = clean(r?.month) || MONTHS[n - 1] || `Month ${n}`
      const comment = clean(r?.comments)
      font('italic', 8.5, COLOR.mid)
      const lines = comment ? doc.splitTextToSize(comment, colC - 16) : []
      const rowH = Math.max(28, 14 + lines.length * 11.5)
      ensure(rowH)

      setFill(COLOR.white)
      setDraw(COLOR.border)
      doc.setLineWidth(0.6)
      doc.rect(M, st.y, CW, rowH, 'FD')
      doc.line(M + colM, st.y, M + colM, st.y + rowH)
      doc.line(M + colM + colS, st.y, M + colM + colS, st.y + rowH)

      font('bold', 9, COLOR.text)
      doc.text(label, M + 8, st.y + 17)

      if (r && r.score !== null && r.score !== undefined) {
        const s = Number(r.score)
        font('bold', 14, scoreColor(s))
        doc.text(`${s}/10`, M + colM + 8, st.y + 17)
        font('normal', 7, scoreColor(s))
        doc.text(scoreLabel(s).toUpperCase(), M + colM + 8, st.y + 26 > st.y + rowH - 2 ? st.y + rowH - 3 : st.y + 26)
      } else {
        font('italic', 8.5, COLOR.light)
        doc.text('Pending', M + colM + 8, st.y + 17)
      }

      if (lines.length) {
        font('italic', 8.5, COLOR.mid)
        lines.forEach((l, i) => doc.text(l, M + colM + colS + 8, st.y + 14 + i * 11.5))
      } else {
        font('italic', 8.5, COLOR.light)
        doc.text(r ? 'No comment recorded' : 'Not yet reviewed', M + colM + colS + 8, st.y + 17)
      }
      st.y += rowH
    })
    st.y += 18
  }

  function field(label, value) {
    const t = clean(value)
    if (!t) return
    ensure(28)
    font('bold', 7, COLOR.light)
    doc.text(label.toUpperCase(), M + 12, st.y + 7)
    st.y += 11
    para(t, M + 12, CW - 24, { size: 9.5, color: COLOR.text })
    st.y += 5
  }

  function diagramBlock(e) {
    if (!e.diagram_url) return
    const img = diagrams[e.id]
    if (img) {
      const f = fit(img.w, img.h, 320, 230)
      ensure(f.h + 24)
      font('bold', 7, COLOR.light)
      doc.text('DIAGRAM / SKETCH', M + 12, st.y + 7)
      st.y += 11
      doc.addImage(img.data, 'JPEG', M + 12, st.y, f.w, f.h)
      setDraw(COLOR.border)
      doc.setLineWidth(0.8)
      doc.rect(M + 12, st.y, f.w, f.h)
      st.y += f.h + 10
    } else {
      ensure(30)
      font('bold', 7, COLOR.light)
      doc.text('DIAGRAM / SKETCH', M + 12, st.y + 7)
      st.y += 11
      font('normal', 9, [37, 99, 235])
      doc.textWithLink(isPdfUrl(e.diagram_url) ? 'Open attached diagram (PDF)' : 'Open attached diagram', M + 12, st.y + 9, { url: e.diagram_url })
      st.y += 18
    }
  }

  function renderEntry(e) {
    ensure(24 + 54)
    setFill(COLOR.bg)
    setDraw(COLOR.border)
    doc.setLineWidth(0.6)
    doc.rect(M, st.y, CW, 22, 'FD')
    setFill(COLOR.green)
    doc.rect(M, st.y, 3, 22, 'F')
    font('bold', 9.5, COLOR.text)
    doc.text(fmtLong(e.entry_date) || clean(e.day_of_week), M + 12, st.y + 14.5)
    if (clean(e.arrival_time)) {
      font('normal', 8.5, COLOR.light)
      doc.text(`Time: ${clean(e.arrival_time)} - ${clean(e.departure_time) || '--'}`, M + CW - 8, st.y + 14.5, { align: 'right' })
    }
    st.y += 22 + 8

    field('Activities performed', e.activities_performed)
    field('Skills acquired', e.skills_acquired)
    field('Challenges / observations', e.challenges)
    field("Supervisor's comment", e.supervisor_comment)
    diagramBlock(e)
    st.y += 8
  }

  function entriesSection() {
    sectionBar('Logbook entries')
    const shown = entries.filter(hasContent)
    if (!shown.length) {
      para('No logbook entries have been filled yet.', M + 4, CW - 8, { style: 'italic', size: 10, color: COLOR.light })
      st.y += 10
      return
    }
    const weeks = [...new Set(shown.map(e => Number(e.week_number)))].sort((a, b) => a - b)
    weeks.forEach(wk => {
      const all = entries.filter(e => Number(e.week_number) === wk)
      const weekShown = shown.filter(e => Number(e.week_number) === wk)
      const weekFilled = all.filter(e => clean(e.activities_performed)).length
      const first = all[0]?.entry_date
      const last = all[all.length - 1]?.entry_date

      ensure(26 + 24 + 54)
      setFill(COLOR.green)
      doc.rect(M, st.y, CW, 20, 'F')
      font('bold', 9, COLOR.white)
      doc.text(`WEEK ${wk}   |   ${fmtShort(first)} - ${fmtShort(last)} 2026`, M + 8, st.y + 13.5)
      font('normal', 8.5, COLOR.white)
      doc.text(`${weekFilled} of ${all.length} filled`, M + CW - 8, st.y + 13.5, { align: 'right' })
      st.y += 28

      weekShown.forEach(renderEntry)
    })
  }

  function signOff() {
    ensure(100)
    st.y += 14
    const w = (CW - 40) / 3
    ;['Trainee', 'Instructor', 'Programme Coordinator'].forEach((label, i) => {
      const x = M + i * (w + 20)
      setDraw(COLOR.text)
      doc.setLineWidth(0.8)
      doc.line(x, st.y + 40, x + w, st.y + 40)
      font('bold', 8, COLOR.text)
      doc.text(label, x, st.y + 52)
      font('normal', 7.5, COLOR.light)
      doc.text('Signature / Date', x, st.y + 62)
    })
    st.y += 78
    para(
      `Generated on ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} from the IDEAS-TVET Portal.`,
      M, CW, { size: 7.5, color: COLOR.light }
    )
  }

  // ---------- build ----------
  titleBlock()
  profileCard()
  statsRow()
  reviewsTable()
  entriesSection()
  signOff()

  // footers on every page
  const n = doc.getNumberOfPages()
  for (let i = 1; i <= n; i++) {
    doc.setPage(i)
    setDraw(COLOR.gold)
    doc.setLineWidth(0.8)
    doc.line(M, PAGE_H - 34, PAGE_W - M, PAGE_H - 34)
    font('normal', 7, COLOR.light)
    doc.text('IDEAS-TVET Programme  |  Web3.0 Alliance Limited  |  ideas.theweb3alliance.org  |  CONFIDENTIAL', M, PAGE_H - 22)
    doc.text(`Page ${i} of ${n}`, PAGE_W - M, PAGE_H - 22, { align: 'right' })
  }

  return doc
}

// Browser only: downloads an image and returns a compressed JPEG data URL with its size
export function loadImageData(url) {
  return new Promise(resolve => {
    if (!url) return resolve(null)
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const maxDim = 1200
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight))
        const w = Math.max(1, Math.round(img.naturalWidth * scale))
        const h = Math.max(1, Math.round(img.naturalHeight * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)
        resolve({ data: canvas.toDataURL('image/jpeg', 0.8), w, h })
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    // new query string avoids a cached copy that was stored without CORS headers
    img.src = url + (url.includes('?') ? '&' : '?') + 'pdf=1'
  })
}

export { isPdfUrl }
