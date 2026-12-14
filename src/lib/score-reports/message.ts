export function buildScoreReportMessage(params: {
  studentName: string
  tutorName: string
  scorePercent: number
  description: string
  subjectName?: string | null
}): string {
  const lines = [
    `Przesyłamy wynik ucznia ${params.studentName} z zajęć u tutora ${params.tutorName}.`,
    '',
    `Wynik: ${params.scorePercent}%`,
  ]

  if (params.subjectName?.trim()) {
    lines.push(`Przedmiot: ${params.subjectName.trim()}`)
  }

  lines.push('', params.description.trim())

  return lines.join('\n')
}
