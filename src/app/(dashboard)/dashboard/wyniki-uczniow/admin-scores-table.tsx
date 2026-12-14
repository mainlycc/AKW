'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { format } from '@/lib/date-fns'
import { pl } from 'date-fns/locale'
import { IconMail } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ComposeSendDialog } from '@/components/messaging/compose-send-dialog'
import type { NotificationChannel } from '@/lib/types/notifications'
import { sendScoreReportsToParents } from './actions'
import { StudentNameLink } from '@/components/student-name-link'
import { TutorNameLink } from '@/components/tutor-name-link'

export type AdminScoreRow = {
  id: string
  createdAt: string
  studentId: string
  studentName: string
  studentFirstName: string
  studentLastName: string
  tutorId: string
  tutorName: string
  subjectName: string | null
  scorePercent: number
  description: string
  notes: string | null
  status: 'pending' | 'sent'
  sentAt: string | null
  sentChannel: string | null
  parentName: string
  hasEmail: boolean
  hasPhone: boolean
}

function matchesSearch(row: AdminScoreRow, q: string) {
  if (!q) return true
  return (
    row.studentName.toLowerCase().includes(q) ||
    row.tutorName.toLowerCase().includes(q) ||
    (row.subjectName || '').toLowerCase().includes(q) ||
    row.description.toLowerCase().includes(q) ||
    (row.notes || '').toLowerCase().includes(q)
  )
}

function channelLabel(channel: string | null) {
  if (channel === 'email') return 'e-mail'
  if (channel === 'sms') return 'SMS'
  if (channel === 'both') return 'e-mail + SMS'
  return null
}

export function AdminScoresTable({ reports }: { reports: AdminScoreRow[] }) {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [composeOpen, setComposeOpen] = useState(false)
  const [composeIds, setComposeIds] = useState<string[]>([])

  const q = search.toLowerCase().trim()

  const pendingRows = useMemo(
    () => reports.filter((row) => row.status === 'pending' && matchesSearch(row, q)),
    [reports, q]
  )

  const historyRows = useMemo(
    () =>
      reports
        .filter((row) => row.status === 'sent' && matchesSearch(row, q))
        .sort((a, b) => {
          const aTime = new Date(a.sentAt || a.createdAt).getTime()
          const bTime = new Date(b.sentAt || b.createdAt).getTime()
          return bTime - aTime
        }),
    [reports, q]
  )

  const allPendingSelected =
    pendingRows.length > 0 && pendingRows.every((row) => selectedIds.has(row.id))

  const toggleAll = (checked: boolean) => {
    const next = new Set(selectedIds)
    if (checked) {
      pendingRows.forEach((row) => next.add(row.id))
    } else {
      pendingRows.forEach((row) => next.delete(row.id))
    }
    setSelectedIds(next)
  }

  const toggleOne = (id: string, checked: boolean) => {
    const next = new Set(selectedIds)
    if (checked) next.add(id)
    else next.delete(id)
    setSelectedIds(next)
  }

  const openCompose = (ids: string[]) => {
    const pending = ids.filter((id) => reports.find((r) => r.id === id)?.status === 'pending')
    if (pending.length === 0) {
      toast.error('Wybierz niewysłane wyniki')
      return
    }
    setComposeIds(pending)
    setComposeOpen(true)
  }

  const composeRows = reports.filter((row) => composeIds.includes(row.id))
  const defaultMessage =
    composeRows.length === 1
      ? composeRows[0].notes?.trim() ||
        `Wynik: ${composeRows[0].scorePercent}% (${composeRows[0].description}).`
      : 'Przekazujemy wyniki z zajęć.'

  const emailAvailable = composeRows.filter((r) => r.hasEmail).length
  const smsAvailable = composeRows.filter((r) => r.hasPhone).length

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-semibold">Do wysłania</h2>
            <p className="text-sm text-muted-foreground">
              Oceny dodane przez tutorów, które jeszcze nie trafiły do rodziców.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Input
              placeholder="Szukaj ucznia, tutora, zakresu…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="sm:max-w-xs"
            />
            <Button
              disabled={selectedIds.size === 0}
              onClick={() => openCompose(Array.from(selectedIds))}
            >
              <IconMail className="mr-2 h-4 w-4" />
              Wyślij zaznaczone
            </Button>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[40px]">
                <Checkbox
                  checked={allPendingSelected}
                  onCheckedChange={(v) => toggleAll(!!v)}
                  aria-label="Zaznacz wszystkie niewysłane"
                  disabled={pendingRows.length === 0}
                />
              </TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Uczeń</TableHead>
              <TableHead>Tutor</TableHead>
              <TableHead>Przedmiot</TableHead>
              <TableHead>Wynik</TableHead>
              <TableHead>Zakres</TableHead>
              <TableHead>Uwagi</TableHead>
              <TableHead>Rodzic</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {pendingRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={11} className="h-24 text-center text-muted-foreground">
                  Brak niewysłanych ocen — pojawią się tutaj, gdy tutor doda nową ocenę.
                </TableCell>
              </TableRow>
            ) : (
              pendingRows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.has(row.id)}
                      onCheckedChange={(v) => toggleOne(row.id, !!v)}
                      aria-label={`Zaznacz ${row.studentName}`}
                    />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {format(new Date(row.createdAt), 'd MMM yyyy, HH:mm', { locale: pl })}
                  </TableCell>
                  <TableCell>
                    <StudentNameLink
                      student={{
                        id: row.studentId,
                        first_name: row.studentFirstName,
                        last_name: row.studentLastName,
                      }}
                      isAdmin
                      className="font-medium"
                    />
                  </TableCell>
                  <TableCell>
                    <TutorNameLink tutorId={row.tutorId} name={row.tutorName} />
                  </TableCell>
                  <TableCell>{row.subjectName || '—'}</TableCell>
                  <TableCell className="font-medium">{row.scorePercent}%</TableCell>
                  <TableCell className="max-w-[180px] truncate" title={row.description}>
                    {row.description}
                  </TableCell>
                  <TableCell className="max-w-[180px] truncate" title={row.notes || undefined}>
                    {row.notes || '—'}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <span className="text-sm">{row.parentName}</span>
                      <div className="flex gap-1">
                        {row.hasEmail ? (
                          <Badge variant="outline">e-mail</Badge>
                        ) : (
                          <Badge variant="secondary">brak e-mail</Badge>
                        )}
                        {row.hasPhone ? (
                          <Badge variant="outline">SMS</Badge>
                        ) : (
                          <Badge variant="secondary">brak SMS</Badge>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">Niewysłane</Badge>
                  </TableCell>
                  <TableCell>
                    <Button variant="outline" size="sm" onClick={() => openCompose([row.id])}>
                      Wyślij do rodzica
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Historia</CardTitle>
          <p className="text-sm text-muted-foreground font-normal">
            Oceny już wysłane do rodziców.
          </p>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Wysłano</TableHead>
                <TableHead>Uczeń</TableHead>
                <TableHead>Tutor</TableHead>
                <TableHead>Przedmiot</TableHead>
                <TableHead>Wynik</TableHead>
                <TableHead>Zakres</TableHead>
                <TableHead>Uwagi</TableHead>
                <TableHead>Rodzic</TableHead>
                <TableHead>Kanał</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {historyRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                    Brak wysłanych ocen — pojawią się tutaj po wysyłce do rodziców.
                  </TableCell>
                </TableRow>
              ) : (
                historyRows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap">
                      {format(
                        new Date(row.sentAt || row.createdAt),
                        'd MMM yyyy, HH:mm',
                        { locale: pl }
                      )}
                    </TableCell>
                    <TableCell>
                      <StudentNameLink
                        student={{
                          id: row.studentId,
                          first_name: row.studentFirstName,
                          last_name: row.studentLastName,
                        }}
                        isAdmin
                        className="font-medium"
                      />
                    </TableCell>
                    <TableCell>
                      <TutorNameLink tutorId={row.tutorId} name={row.tutorName} />
                    </TableCell>
                    <TableCell>{row.subjectName || '—'}</TableCell>
                    <TableCell className="font-medium">{row.scorePercent}%</TableCell>
                    <TableCell className="max-w-[180px] truncate" title={row.description}>
                      {row.description}
                    </TableCell>
                    <TableCell className="max-w-[180px] truncate" title={row.notes || undefined}>
                      {row.notes || '—'}
                    </TableCell>
                    <TableCell>{row.parentName}</TableCell>
                    <TableCell>
                      <Badge>
                        Wysłane
                        {channelLabel(row.sentChannel)
                          ? ` (${channelLabel(row.sentChannel)})`
                          : ''}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ComposeSendDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
        title="Wyślij wynik do rodzica"
        description={
          composeRows.length === 1
            ? `Wiadomość do rodzica ucznia ${composeRows[0].studentName}.`
            : `Wiadomość do rodziców ${composeRows.length} uczniów. Każdy rodzic dostanie wynik swojego dziecka.`
        }
        defaultMessage={defaultMessage}
        defaultChannel="email"
        stats={{
          totalRecipients: composeRows.length,
          emailAvailable,
          smsAvailable,
          emailUnavailable: composeRows.length - emailAvailable,
          smsUnavailable: composeRows.length - smsAvailable,
        }}
        confirmLabel="Wyślij"
        onSend={async ({ message, channel }: { message: string; channel: NotificationChannel }) => {
          const result = await sendScoreReportsToParents({
            reportIds: composeIds,
            message,
            channel,
          })
          if (!result.success) {
            throw new Error(result.error || 'Nie udało się wysłać')
          }
          if (result.failedCount) {
            toast.warning(
              `Wysłano ${result.sentCount}, niepowodzenia: ${result.failedCount}. ${result.error || ''}`
            )
          } else {
            toast.success(
              result.sentCount === 1
                ? 'Wynik został wysłany do rodzica'
                : `Wysłano ${result.sentCount} wyników`
            )
          }
          setSelectedIds(new Set())
          setComposeIds([])
          router.refresh()
        }}
      />
    </div>
  )
}
