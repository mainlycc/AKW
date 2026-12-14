export interface StudentScoreEmailData {
  parentName: string
  studentName: string
  scorePercent: number
  description: string
  notes?: string | null
  tutorName: string
  subjectName?: string | null
  message: string
  headerImageUrl: string
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function generateStudentScoreEmail(data: StudentScoreEmailData) {
  const {
    parentName,
    studentName,
    scorePercent,
    description,
    notes,
    tutorName,
    subjectName,
    message,
    headerImageUrl,
  } = data

  const subjectLine = subjectName?.trim()
    ? `<p style="margin: 8px 0 0; color: #555;"><strong>Przedmiot:</strong> ${escapeHtml(subjectName.trim())}</p>`
    : ''
  const intro = `Przesyłamy wynik ucznia ${studentName} z zajęć u tutora ${tutorName}.`
  const notesBlock = notes?.trim()
    ? `<div style="background: white; border-left: 4px solid #94a3b8; padding: 20px; margin: 20px 0; white-space: pre-wrap;">
      <p style="margin: 0 0 8px; font-size: 13px; color: #666;"><strong>Uwagi tutora</strong></p>
      ${escapeHtml(notes.trim()).replace(/\n/g, '<br>')}
    </div>`
    : ''

  const trimmedMessage = message.trim()
  const messageIsDuplicate =
    !trimmedMessage ||
    trimmedMessage === intro ||
    trimmedMessage === `Przesyłamy wynik ucznia ${studentName} z zajęć u tutora ${tutorName}.` ||
    trimmedMessage === 'Przesyłamy wynik z zajęć.'
  const messageBlock = !messageIsDuplicate
    ? `<div style="background: white; border-left: 4px solid #94a3b8; padding: 20px; margin: 20px 0; white-space: pre-wrap;">
      <p style="margin: 0 0 8px; font-size: 13px; color: #666;"><strong>Dodatkowa wiadomość</strong></p>
      ${escapeHtml(trimmedMessage).replace(/\n/g, '<br>')}
    </div>`
    : ''

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Wynik ucznia — Akademia Wiedzy</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="text-align: center; border-radius: 10px 10px 0 0; overflow: hidden;">
    <img src="${headerImageUrl}" alt="Akademia Wiedzy" style="display: block; width: 100%; max-width: 600px; height: auto; border: 0; margin: 0 auto;" />
  </div>

  <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px;">
    <h2 style="color: #333; margin-top: 0;">Wynik z zajęć</h2>

    <p>Dzień dobry ${escapeHtml(parentName)},</p>

    <p>Informujemy o wyniku ucznia <strong>${escapeHtml(studentName)}</strong> z zajęć prowadzonych przez tutora ${escapeHtml(tutorName)}.</p>

    <div style="background: white; border: 2px solid #667eea; border-radius: 8px; padding: 20px; margin: 20px 0; text-align: center;">
      <p style="margin: 0; font-size: 14px; color: #666;">Wynik</p>
      <p style="margin: 8px 0 0; font-size: 36px; font-weight: bold; color: #667eea;">${scorePercent}%</p>
      ${subjectLine}
    </div>

    <div style="background: white; border-left: 4px solid #667eea; padding: 20px; margin: 20px 0; white-space: pre-wrap;">
      <p style="margin: 0 0 8px; font-size: 13px; color: #666;"><strong>Zakres</strong></p>
      ${escapeHtml(description).replace(/\n/g, '<br>')}
    </div>

    ${notesBlock}

    ${messageBlock}

    <p style="margin-top: 30px; color: #666; font-size: 14px;">
      W razie pytań, prosimy o kontakt.
    </p>

    <p style="margin-top: 20px; color: #666; font-size: 14px;">
      Pozdrawiamy,<br>
      <strong>Zespół Akademii Wiedzy</strong>
    </p>
  </div>

  <div style="text-align: center; margin-top: 20px; color: #999; font-size: 12px;">
    <p>© ${new Date().getFullYear()} Akademia Wiedzy. Wszelkie prawa zastrzeżone.</p>
    <p>To jest automatyczna wiadomość, prosimy nie odpowiadać na ten email.</p>
  </div>
</body>
</html>
  `.trim()
}
