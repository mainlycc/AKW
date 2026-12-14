'use client'

import { useState, useMemo, useEffect } from "react"
import { useRouter } from "next/navigation"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { ReportDetailDialog } from "./report-detail-dialog"
import { autoApproveSubmittedReports, sendReportReminderToTutor } from "./actions"
import { IconDownload, IconSearch, IconMail } from "@tabler/icons-react"
import { toast } from "sonner"
import type { NotificationChannel } from "@/lib/types/notifications"
import { ComposeSendDialog } from "@/components/messaging/compose-send-dialog"
import { TutorNameLink } from "@/components/tutor-name-link"
import { LABELS, completedLessonsReminderMessage } from "@/lib/labels/reports-declarations"

interface ReportEntry {
  id: string
  hours: number
  students: {
    id: string
    first_name: string
    last_name: string
  }
}

interface MonthlyReport {
  id: string
  month: number
  year: number
  status: string
  total_hours: number
  total_amount: number | null
  submitted_at: string | null
  profiles: {
    id: string
    full_name: string
    hourly_rate: number | null
  }
  monthly_report_entries: ReportEntry[]
}

interface Tutor {
  id: string
  full_name: string
}

interface ReportsManagementProps {
  reports: MonthlyReport[]
  tutors?: Tutor[]
  adminId: string
}

const months = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień']

const monthOptions = [
  { value: 1, label: 'Styczeń' },
  { value: 2, label: 'Luty' },
  { value: 3, label: 'Marzec' },
  { value: 4, label: 'Kwiecień' },
  { value: 5, label: 'Maj' },
  { value: 6, label: 'Czerwiec' },
  { value: 7, label: 'Lipiec' },
  { value: 8, label: 'Sierpień' },
  { value: 9, label: 'Wrzesień' },
  { value: 10, label: 'Październik' },
  { value: 11, label: 'Listopad' },
  { value: 12, label: 'Grudzień' },
]

// Funkcja formatująca godziny bez końcowych zer
const formatHours = (hours: number): string => {
  return parseFloat(hours.toFixed(2)).toString()
}

export function ReportsManagement({ reports, tutors = [], adminId }: ReportsManagementProps) {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [searchMissing, setSearchMissing] = useState('')
  const [selectedReport, setSelectedReport] = useState<MonthlyReport | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  
  // Stan dla wyboru okresu do przypomnień
  const currentDate = new Date()
  // "all" = wszystkie miesiące (domyślnie w raportach tutorów)
  const [reminderMonth, setReminderMonth] = useState<string>('all')
  const [reminderYear, setReminderYear] = useState(currentDate.getFullYear())
  const [sendingSelectedReminders, setSendingSelectedReminders] = useState(false)
  const [selectedTutorIds, setSelectedTutorIds] = useState<Set<string>>(new Set())
  const [composeChannel, setComposeChannel] = useState<NotificationChannel>('email')
  const [composeOpen, setComposeOpen] = useState(false)
  const [composeDefaultMessage, setComposeDefaultMessage] = useState('')

  const reminderMonthNumber = useMemo(() => {
    if (reminderMonth === 'all') return null
    const parsed = Number.parseInt(reminderMonth, 10)
    return Number.isFinite(parsed) ? parsed : null
  }, [reminderMonth])
  
  // Generuj listę lat (bieżący rok i 2 lata wstecz)
  const years = Array.from({ length: 3 }, (_, i) => currentDate.getFullYear() - i)

  // Automatycznie zatwierdź wszystkie złożone raporty przy załadowaniu
  useEffect(() => {
    const autoApprove = async () => {
      try {
        await autoApproveSubmittedReports()
        router.refresh()
      } catch (error) {
        console.error('Error auto-approving reports:', error)
      }
    }
    autoApprove()
  }, [router])

  const filteredReports = useMemo(() => {
    // Najpierw filtruj po wybranym okresie
    let filtered = reports.filter(report => {
      if (reminderMonthNumber === null) return report.year === reminderYear
      return report.month === reminderMonthNumber && report.year === reminderYear
    })
    
    // Następnie filtruj po wyszukiwaniu (jeśli jest)
    if (!search.trim()) return filtered
    
    const searchLower = search.toLowerCase().trim()
    return filtered.filter(report => {
      const fullNameLower = report.profiles.full_name.toLowerCase()
      
      // Wyszukiwanie po pełnym imieniu i nazwisku
      if (fullNameLower.includes(searchLower)) {
        return true
      }
      
      // Wyszukiwanie po osobnych słowach (imię lub nazwisko)
      const nameWords = fullNameLower.split(/\s+/)
      const searchWords = searchLower.split(/\s+/)
      
      // Sprawdź czy wszystkie słowa z wyszukiwania znajdują się w imieniu/nazwisku
      return searchWords.every(word => 
        nameWords.some(nameWord => nameWord.includes(word))
      )
    })
  }, [reports, search, reminderMonthNumber, reminderYear])

  const handleRowClick = (report: MonthlyReport) => {
    setSelectedReport(report)
    setDialogOpen(true)
  }

  const handleExportCSV = () => {
    const headers = ['Tutor', 'Miesiąc', 'Rok', 'Godziny', 'Stawka (zł/h)', 'Kwota (zł)']
    const rows = filteredReports.map(r => [
      r.profiles.full_name,
      r.month,
      r.year,
      r.total_hours.toFixed(2),
      (r.profiles.hourly_rate || 0).toFixed(0),
      (r.total_amount || 0).toFixed(2),
    ])

    const csv = [headers, ...rows].map(row => row.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `raporty-tutorow-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  const handleExportMonthDetails = () => {
    if (reminderMonthNumber === null) {
      toast.error('Wybierz konkretny miesiąc, aby wyeksportować szczegóły.')
      return
    }

    const monthReports = reports
      .filter((r) => r.month === reminderMonthNumber && r.year === reminderYear)
      .sort((a, b) => a.profiles.full_name.localeCompare(b.profiles.full_name, 'pl'))

    if (monthReports.length === 0) {
      toast.error('Brak raportów do eksportu w wybranym miesiącu.')
      return
    }

    const blocks = monthReports.map((report) => {
      const entries = [...report.monthly_report_entries].sort((a, b) => {
        const nameA = `${a.students.last_name} ${a.students.first_name}`
        const nameB = `${b.students.last_name} ${b.students.first_name}`
        return nameA.localeCompare(nameB, 'pl')
      })

      const studentLines = entries.map(
        (entry) =>
          `${entry.students.first_name} ${entry.students.last_name} - ${formatHours(entry.hours)}`
      )

      return `${report.profiles.full_name}:\n${studentLines.join('\n')}`
    })

    const text = blocks.join('\n\n') + '\n'
    const blob = new Blob(['\uFEFF' + text], { type: 'text/plain;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `raporty-tutorow_${reminderMonthNumber}-${reminderYear}.txt`
    a.click()
    window.URL.revokeObjectURL(url)
  }

  // Znajdź tutorów bez złożonego raportu za wybrany okres
  const tutorsWithoutReports = useMemo(() => {
    // Lista "Nie złożone" i przypomnienia mają sens tylko dla konkretnego miesiąca
    if (reminderMonthNumber === null) return []

    // Utwórz zbiór ID tutorów, którzy mają złożony raport (submitted, approved, paid) za wybrany okres
    const tutorsWithReports = new Set(
      reports
        .filter(r => 
          r.month === reminderMonthNumber && 
          r.year === reminderYear && 
          ['submitted', 'approved', 'paid'].includes(r.status)
        )
        .map(r => r.profiles.id)
    )

    // Zwróć tutorów, którzy nie mają złożonego raportu
    return tutors.filter(tutor => !tutorsWithReports.has(tutor.id))
  }, [reports, tutors, reminderMonthNumber, reminderYear])

  function filterTutorsBySearch(list: Tutor[], query: string) {
    if (!query.trim()) return list

    const searchLower = query.toLowerCase().trim()
    return list.filter((tutor) => {
      const fullNameLower = tutor.full_name.toLowerCase()

      // Wyszukiwanie po pełnym imieniu i nazwisku
      if (fullNameLower.includes(searchLower)) {
        return true
      }

      // Wyszukiwanie po osobnych słowach (imię lub nazwisko)
      const nameWords = fullNameLower.split(/\s+/)
      const searchWords = searchLower.split(/\s+/)

      // Sprawdź czy wszystkie słowa z wyszukiwania znajdują się w imieniu/nazwisku
      return searchWords.every((word) =>
        nameWords.some((nameWord) => nameWord.includes(word))
      )
    })
  }

  // Filtrowanie tutorów bez raportu po wyszukiwaniu
  const filteredTutorsWithoutReports = useMemo(() => {
    return filterTutorsBySearch(tutorsWithoutReports, searchMissing)
  }, [tutorsWithoutReports, searchMissing])

  // Funkcje do zarządzania zaznaczeniami
  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      const newSelected = new Set(selectedTutorIds)
      filteredTutorsWithoutReports.forEach((t) => newSelected.add(t.id))
      setSelectedTutorIds(newSelected)
    } else {
      const newSelected = new Set(selectedTutorIds)
      filteredTutorsWithoutReports.forEach((t) => newSelected.delete(t.id))
      setSelectedTutorIds(newSelected)
    }
  }

  const toggleSelectTutor = (tutorId: string) => {
    const newSelected = new Set(selectedTutorIds)
    if (newSelected.has(tutorId)) {
      newSelected.delete(tutorId)
    } else {
      newSelected.add(tutorId)
    }
    setSelectedTutorIds(newSelected)
  }

  const isAllSelected =
    filteredTutorsWithoutReports.length > 0 &&
    filteredTutorsWithoutReports.every((t) => selectedTutorIds.has(t.id))
  const isSomeSelected = filteredTutorsWithoutReports.some((t) => selectedTutorIds.has(t.id))

  const getDefaultReminderMessage = (month: number, year: number) => {
    const monthLabel = months[month - 1] || `${month}`
    return completedLessonsReminderMessage(monthLabel, year)
  }

  const openComposeForSelected = () => {
    if (reminderMonthNumber === null) {
      toast.info('Wybierz konkretny miesiąc, aby wysłać przypomnienia.')
      return
    }
    setComposeDefaultMessage(getDefaultReminderMessage(reminderMonthNumber, reminderYear))
    setComposeOpen(true)
  }

  return (
    <div className="space-y-4">
      {/* Wybór okresu - wspólny dla obu zakładek */}
      <div className="flex items-end gap-4 flex-wrap border-2 border-primary/25 rounded-md p-4 bg-primary/5">
        <div className="flex items-center gap-2">
          <Label className="text-sm font-semibold">Okres raportów:</Label>
        </div>
        <div className="grid grid-cols-3 gap-4 max-w-3xl">
          <div className="space-y-2">
            <Label htmlFor="reminder-month" className="font-medium">Miesiąc</Label>
            <Select
              value={reminderMonth}
              onValueChange={(v) => {
                setReminderMonth(v)
                setSelectedTutorIds(new Set())
                setSearchMissing('')
              }}
            >
              <SelectTrigger id="reminder-month" className="font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Wszystkie</SelectItem>
                {monthOptions.map(m => (
                  <SelectItem key={m.value} value={m.value.toString()}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="reminder-year" className="font-medium">Rok</Label>
            <Select
              value={reminderYear.toString()}
              onValueChange={(v) => {
                setReminderYear(parseInt(v))
                setSelectedTutorIds(new Set())
                setSearchMissing('')
              }}
            >
              <SelectTrigger id="reminder-year" className="font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {years.map(y => (
                  <SelectItem key={y} value={y.toString()}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="submitted" className="space-y-4">
        <TabsList>
          <TabsTrigger value="submitted">
            {LABELS.submittedCompletedLessons}
          </TabsTrigger>
          <TabsTrigger value="missing">
            Nie złożone
          </TabsTrigger>
        </TabsList>

        {/* Tab: Złożone raporty */}
        <TabsContent value="submitted" className="space-y-4">
          {/* Wyszukiwarka i przyciski */}
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <IconSearch className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Szukaj po nazwisku tutora..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>
            <Button variant="outline" onClick={handleExportCSV}>
              <IconDownload className="mr-2 h-4 w-4" />
              CSV
            </Button>
            <Button
              variant="outline"
              onClick={handleExportMonthDetails}
              disabled={reminderMonthNumber === null}
            >
              <IconDownload className="mr-2 h-4 w-4" />
              Eksport miesiąca
            </Button>
          </div>

          {/* Table */}
          <div className="rounded-md border">
            <Table className="w-full">
              <colgroup>
                <col className="w-[20%]" />
                <col className="w-[20%]" />
                <col className="w-[20%]" />
                <col className="w-[20%]" />
                <col className="w-[20%]" />
              </colgroup>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-4">Tutor</TableHead>
                  <TableHead className="px-4">Okres</TableHead>
                  <TableHead className="px-4 text-right">Godziny</TableHead>
                  <TableHead className="px-4 text-right">Stawka</TableHead>
                  <TableHead className="px-4 text-right">Kwota</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredReports.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground">
                      {LABELS.noCompletedLessonsToDisplay}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredReports.map((report) => (
                    <TableRow 
                      key={report.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleRowClick(report)}
                    >
                      <TableCell className="px-4 font-medium">
                        <TutorNameLink
                          tutorId={report.profiles.id}
                          name={report.profiles.full_name}
                          className="font-medium"
                        />
                      </TableCell>
                      <TableCell className="px-4">
                        <span className="font-semibold">
                          {months[report.month - 1]} {report.year}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 text-right">{formatHours(report.total_hours)} h</TableCell>
                      <TableCell className="px-4 text-right">
                        {report.profiles.hourly_rate ? `${report.profiles.hourly_rate.toFixed(0)} zł` : '-'}
                      </TableCell>
                      <TableCell className="px-4 text-right">
                        {report.total_amount ? `${report.total_amount.toFixed(2)} zł` : '-'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Tab: Nie złożone */}
        <TabsContent value="missing" className="space-y-4">
          {/* Wyszukiwarka i przyciski */}
          <div className="flex items-center gap-4 flex-wrap">
            <div className="relative flex-1 max-w-md">
              <IconSearch className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Szukaj po nazwisku tutora..."
                value={searchMissing}
                onChange={(e) => setSearchMissing(e.target.value)}
                className="pl-8"
              />
            </div>
            <div className="flex gap-2">

              <Button
                onClick={openComposeForSelected}
                disabled={selectedTutorIds.size === 0 || sendingSelectedReminders || reminderMonthNumber === null}
                variant="default"
              >
                <IconMail className="mr-2 h-4 w-4" />
                {sendingSelectedReminders ? 'Wysyłanie...' : `Wyślij (${selectedTutorIds.size})`}
              </Button>
            </div>
          </div>

          {/* Table */}
          {tutorsWithoutReports.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground border rounded-md">

              {reminderMonthNumber === null ? (
                <p>Wybierz konkretny miesiąc, aby sprawdzić brakujące raporty i wysyłać przypomnienia.</p>
              ) : (
                <p>{LABELS.allTutorsSubmittedCompletedLessons(months[reminderMonthNumber - 1], reminderYear)}</p>
              )}
            </div>
          ) : (
            <div className="rounded-md border">
              <Table className="w-full">
                <colgroup>
                  <col className="w-[50px]" />
                  <col className="w-[50%]" />
                  <col className="w-[auto]" />
                </colgroup>
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-4">
                      <Checkbox
                        checked={isAllSelected ? true : isSomeSelected ? 'indeterminate' : false}
                        onCheckedChange={toggleSelectAll}
                        aria-label="Zaznacz wszystkie"
                      />
                    </TableHead>
                    <TableHead className="px-4">Tutor</TableHead>
                    <TableHead className="px-4">Okres</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTutorsWithoutReports.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        Brak wyników wyszukiwania
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredTutorsWithoutReports.map((tutor) => (
                      <TableRow key={tutor.id}>
                        <TableCell className="px-4">
                          <Checkbox
                            checked={selectedTutorIds.has(tutor.id)}
                            onCheckedChange={() => toggleSelectTutor(tutor.id)}
                            aria-label={`Wybierz ${tutor.full_name}`}
                          />
                        </TableCell>
                        <TableCell className="px-4 font-medium">
                          <TutorNameLink
                            tutorId={tutor.id}
                            name={tutor.full_name}
                            className="font-medium"
                          />
                        </TableCell>
                        <TableCell className="px-4">
                          {reminderMonthNumber === null ? `Wszystkie / ${reminderYear}` : `${months[reminderMonthNumber - 1]} ${reminderYear}`}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <ReportDetailDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        report={selectedReport}
      />

      <ComposeSendDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
        title={LABELS.reminderCompletedLessonsDialog}
        description={
          reminderMonthNumber === null
            ? 'Wybierz konkretny miesiąc, aby wysłać przypomnienia.'
            : `Okres: ${months[reminderMonthNumber - 1]} ${reminderYear}`
        }
        defaultMessage={composeDefaultMessage}
        defaultChannel={composeChannel}
        messagePlaceholder="Wpisz treść przypomnienia..."
        confirmLabel="Wyślij przypomnienie"
        onSend={async ({ message, channel }) => {
          setComposeChannel(channel)
          if (reminderMonthNumber === null) {
            toast.info('Wybierz konkretny miesiąc, aby wysłać przypomnienia.')
            return
          }
          if (selectedTutorIds.size === 0) {
            toast.info('Wybierz przynajmniej jednego tutora.')
            return
          }

          setSendingSelectedReminders(true)
          let successCount = 0
          let errorCount = 0
          const errors: string[] = []
          try {
            for (const tutorId of selectedTutorIds) {
              const tutor = tutorsWithoutReports.find((t) => t.id === tutorId)
              if (!tutor) continue
              const result = await sendReportReminderToTutor(tutorId, reminderMonthNumber, reminderYear, channel, message)
              if (result.success) {
                successCount++
                if (result.error) {
                  errorCount++
                  errors.push(`${tutor.full_name}: ${result.error}`)
                }
              } else {
                errorCount++
                errors.push(`${tutor.full_name}: ${result.error || 'Nie udało się wysłać przypomnienia'}`)
              }
            }

            if (errorCount === 0) {
              toast.success(`Wysłano ${successCount} przypomnień`)
            } else {
              toast.warning(`Wysłano ${successCount} przypomnień, ${errorCount} błędów`)
              if (errors.length > 0) console.error('Errors sending reminders:', errors)
            }

            setSelectedTutorIds(new Set())
            router.refresh()
          } finally {
            setSendingSelectedReminders(false)
          }
        }}
      />
    </div>
  )
}

