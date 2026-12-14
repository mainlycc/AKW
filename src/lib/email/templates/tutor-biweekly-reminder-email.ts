import {
  AVAILABILITY_LABELS,
  biweeklyTutorReminderMessage,
} from '@/lib/labels/availability'

export interface TutorBiweeklyReminderEmailData {
  tutorName: string
  appUrl?: string
}

export function generateTutorBiweeklyReminderEmail(
  data: TutorBiweeklyReminderEmailData
) {
  const { tutorName, appUrl = 'http://localhost:3000' } = data
  const mainMessage = biweeklyTutorReminderMessage()

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${AVAILABILITY_LABELS.biweeklyReminderTitle} - Akademia Wiedzy</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: #0ea5e9; padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
    <h1 style="color: white; margin: 0;">Akademia Wiedzy</h1>
  </div>
  
  <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px;">
    <h2 style="color: #333; margin-top: 0;">${AVAILABILITY_LABELS.biweeklyReminderTitle}</h2>
    
    <p>Dzień dobry ${tutorName},</p>
    
    <p>${mainMessage}</p>
    
    <p style="margin-top: 20px; color: #666; font-size: 14px;">
      Prosimy o aktualizację danych w panelu tutora w najbliższym możliwym terminie.
    </p>
    
    <div style="text-align: center; margin: 30px 0;">
      <a href="${appUrl}/dashboard/kalendarz" 
         style="background: #0ea5e9; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold; margin: 5px;">
        Uzupełnij grafik
      </a>
      <a href="${appUrl}/dashboard/uczniowie" 
         style="background: #0284c7; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold; margin: 5px;">
        Uczniowie
      </a>
    </div>
    
    <p style="margin-top: 20px; color: #666; font-size: 14px;">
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
