'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { format } from '@/lib/date-fns'
import { pl } from 'date-fns/locale'
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
  SCORE_REASON_CUSTOM,
  SCORE_REASON_PRESETS,
  resolveScoreReasonSelection,
} from '@/lib/score-reports/reason-options'
import {
  createScoreReport,
  deletePendingScoreReport,
  updatePendingScoreReport,
} from './actions'
import { StudentNameLink } from '@/components/student-name-link'

export type TutorAssignmentOption = {
  assignmentId: string
  studentId: string
  studentFirstName: string
  studentLastName: string
  subjectName: string | null
}

export type TutorScoreRow = {
  id: string
  studentId: string
  studentFirstName: string
  studentLastName: string
  assignmentId: string | null
  scorePercent: number
  description: string
  notes: string | null
  status: 'pending' | 'sent'
  sentAt: string | null
  createdAt: string
  studentName: string
  subjectName: string | null
}

function uniqueStudents(assignments: TutorAssignmentOption[]) {
  const map = new Map<string, { id: string; name: string }>()
  for (const item of assignments) {
    if (!map.has(item.studentId)) {
      map.set(item.studentId, {
        id: item.studentId,
        name: `${item.studentFirstName} ${item.studentLastName}`.trim(),
      })
    }
  }
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'pl'))
}

function emptyForm() {
  return {
    studentId: '',
    assignmentId: 'none',
    scorePercent: '',
    reasonKey: '',
    customReason: '',
    notes: '',
  }
}

export function TutorScoresView({
  assignments,
  reports,
}: {
  assignments: TutorAssignmentOption[]
  reports: TutorScoreRow[]
}) {
  const router = useRouter()
  const students = useMemo(() => uniqueStudents(assignments), [assignments])

  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const [editRow, setEditRow] = useState<TutorScoreRow | null>(null)
  const [editForm, setEditForm] = useState(emptyForm)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const subjectOptions = assignments.filter((a) => a.studentId === form.studentId)
  const editSubjectOptions = assignments.filter((a) => a.studentId === editForm.studentId)

  const resolveDescription = (reasonKey: string, customReason: string) => {
    if (reasonKey === SCORE_REASON_CUSTOM) return customReason.trim()
    return reasonKey.trim()
  }

  const resetAddForm = () => setForm(emptyForm())

  const openAdd = () => {
    resetAddForm()
    setAddOpen(true)
  }

  const handleStudentChange = (value: string, mode: 'add' | 'edit') => {
    const options = assignments.filter((a) => a.studentId === value)
    const nextAssignment = options.length === 1 ? options[0].assignmentId : 'none'
    if (mode === 'add') {
      setForm((prev) => ({ ...prev, studentId: value, assignmentId: nextAssignment }))
    } else {
      setEditForm((prev) => ({ ...prev, studentId: value, assignmentId: nextAssignment }))
    }
  }

  const handleCreate = async () => {
    const parsed = Number.parseInt(form.scorePercent, 10)
    const description = resolveDescription(form.reasonKey, form.customReason)

    if (!form.studentId) {
      toast.error('Wybierz ucznia')
      return
    }
    if (!form.reasonKey) {
      toast.error('Wybierz zakres oceny')
      return
    }
    if (form.reasonKey === SCORE_REASON_CUSTOM && !description) {
      toast.error('Podaj nazwę własnego zakresu')
      return
    }

    setSaving(true)
    const result = await createScoreReport({
      studentId: form.studentId,
      assignmentId: form.assignmentId === 'none' ? null : form.assignmentId,
      scorePercent: parsed,
      description,
      notes: form.notes,
    })
    setSaving(false)

    if (!result.success) {
      toast.error(result.error || 'Nie udało się dodać oceny')
      return
    }

    toast.success('Ocena została dodana. Administrator może wysłać ją do rodzica.')
    setAddOpen(false)
    resetAddForm()
    router.refresh()
  }

  const openEdit = (row: TutorScoreRow) => {
    const reason = resolveScoreReasonSelection(row.description)
    setEditRow(row)
    setEditForm({
      studentId: row.studentId,
      assignmentId: row.assignmentId ?? 'none',
      scorePercent: String(row.scorePercent),
      reasonKey: reason.reasonKey,
      customReason: reason.customReason,
      notes: row.notes ?? '',
    })
  }

  const handleUpdate = async () => {
    if (!editRow) return
    const description = resolveDescription(editForm.reasonKey, editForm.customReason)

    if (!editForm.reasonKey) {
      toast.error('Wybierz zakres oceny')
      return
    }
    if (editForm.reasonKey === SCORE_REASON_CUSTOM && !description) {
      toast.error('Podaj nazwę własnego zakresu')
      return
    }

    setSaving(true)
    const result = await updatePendingScoreReport({
      id: editRow.id,
      studentId: editForm.studentId,
      assignmentId: editForm.assignmentId === 'none' ? null : editForm.assignmentId,
      scorePercent: Number.parseInt(editForm.scorePercent, 10),
      description,
      notes: editForm.notes,
    })
    setSaving(false)

    if (!result.success) {
      toast.error(result.error || 'Nie udało się zapisać zmian')
      return
    }

    toast.success('Zapisano zmiany')
    setEditRow(null)
    router.refresh()
  }

  const handleDelete = async () => {
    if (!deleteId) return
    const result = await deletePendingScoreReport(deleteId)
    if (!result.success) {
      toast.error(result.error || 'Nie udało się usunąć')
      return
    }
    toast.success('Usunięto ocenę')
    setDeleteId(null)
    router.refresh()
  }

  const FieldHint = ({ children }: { children: React.ReactNode }) => (
    <p className="text-xs text-muted-foreground">{children}</p>
  )

  const renderReasonFields = (
    values: ReturnType<typeof emptyForm>,
    setValues: React.Dispatch<React.SetStateAction<ReturnType<typeof emptyForm>>>
  ) => (
    <>
      <div className="space-y-2">
        <Label>Zakres</Label>
        <Select
          value={values.reasonKey || undefined}
          onValueChange={(value) =>
            setValues((prev) => ({
              ...prev,
              reasonKey: value,
              customReason: value === SCORE_REASON_CUSTOM ? prev.customReason : '',
            }))
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Wybierz zakres oceny" />
          </SelectTrigger>
          <SelectContent>
            {SCORE_REASON_PRESETS.map((preset) => (
              <SelectItem key={preset} value={preset}>
                {preset}
              </SelectItem>
            ))}
            <SelectItem value={SCORE_REASON_CUSTOM}>Inny zakres — wpisz własny</SelectItem>
          </SelectContent>
        </Select>
        <FieldHint>
          Określa, czego dotyczy wynik procentowy (np. egzamin próbny lub inna forma sprawdzenia wiedzy).
        </FieldHint>
      </div>
      {values.reasonKey === SCORE_REASON_CUSTOM ? (
        <div className="space-y-2">
          <Label>Nazwa własnego zakresu</Label>
          <Input
            value={values.customReason}
            onChange={(e) => setValues((prev) => ({ ...prev, customReason: e.target.value }))}
            placeholder="Np. kartkówka z działu ułamków, test diagnostyczny"
          />
          <FieldHint>Podaj zwięzłą, jasną nazwę, która będzie widoczna dla administratora i rodzica.</FieldHint>
        </div>
      ) : null}
      <div className="space-y-2">
        <Label>Uwagi dla rodzica</Label>
        <Textarea
          value={values.notes}
          onChange={(e) => setValues((prev) => ({ ...prev, notes: e.target.value }))}
          placeholder="Np. mocne strony ucznia, obszary do powtórki, zalecenia przed kolejnym sprawdzianem"
          rows={4}
        />
        <FieldHint>
          Pole opcjonalne. Treść trafi do wiadomości wysyłanej rodzicowi przez administratora.
        </FieldHint>
      </div>
    </>
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Historia Twoich ocen</h2>
          <p className="text-sm text-muted-foreground">
            Dodawaj oceny procentowe — administrator wyśle je do rodzica.
          </p>
        </div>
        <Button onClick={openAdd} disabled={students.length === 0}>
          <IconPlus className="mr-2 h-4 w-4" />
          Dodaj ocenę
        </Button>
      </div>

      {students.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nie masz aktywnych uczniów. Ocenę możesz dodać po przypisaniu ucznia.
        </p>
      ) : null}

      <Card>
        <CardHeader className="sr-only">
          <CardTitle>Historia ocen</CardTitle>
        </CardHeader>
        <CardContent>
          {reports.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nie dodałeś jeszcze żadnej oceny.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Uczeń</TableHead>
                  <TableHead>Przedmiot</TableHead>
                  <TableHead>Wynik</TableHead>
                  <TableHead>Zakres</TableHead>
                  <TableHead>Uwagi</TableHead>
                  <TableHead className="w-[1%]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.map((row) => (
                  <TableRow key={row.id}>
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
                        isTutor
                        className="font-medium"
                      />
                    </TableCell>
                    <TableCell>{row.subjectName || '—'}</TableCell>
                    <TableCell className="font-medium">{row.scorePercent}%</TableCell>
                    <TableCell className="max-w-[200px] truncate" title={row.description}>
                      {row.description}
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate" title={row.notes || undefined}>
                      {row.notes || '—'}
                    </TableCell>
                    <TableCell>
                      {row.status === 'pending' ? (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(row)}>
                            <IconPencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteId(row.id)}>
                            <IconTrash className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={addOpen}
        onOpenChange={(open) => {
          setAddOpen(open)
          if (!open) resetAddForm()
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Dodaj ocenę ucznia</DialogTitle>
            <DialogDescription>
              Uzupełnij dane oceny. Administrator otrzyma powiadomienie i będzie mógł przekazać wynik rodzicowi.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Uczeń</Label>
              <Select
                value={form.studentId || undefined}
                onValueChange={(value) => handleStudentChange(value, 'add')}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Wybierz ucznia z aktywnych przypisań" />
                </SelectTrigger>
                <SelectContent>
                  {students.map((student) => (
                    <SelectItem key={student.id} value={student.id}>
                      {student.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldHint>Ocena zostanie powiązana z wybranym uczniem z Twojej listy.</FieldHint>
            </div>
            <div className="space-y-2">
              <Label>Przedmiot nauczania</Label>
              <Select
                value={form.assignmentId}
                onValueChange={(value) => setForm((prev) => ({ ...prev, assignmentId: value }))}
                disabled={!form.studentId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Wybierz przedmiot (opcjonalnie)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Bez wskazania przedmiotu</SelectItem>
                  {subjectOptions.map((option) => (
                    <SelectItem key={option.assignmentId} value={option.assignmentId}>
                      {option.subjectName || 'Przedmiot'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldHint>Opcjonalnie — pomaga wskazać, którego przedmiotu dotyczy ocena.</FieldHint>
            </div>
            <div className="space-y-2">
              <Label>Wynik procentowy</Label>
              <Input
                type="number"
                min={0}
                max={100}
                step={1}
                value={form.scorePercent}
                onChange={(e) => setForm((prev) => ({ ...prev, scorePercent: e.target.value }))}
                placeholder="Np. 78"
              />
              <FieldHint>Podaj wynik w skali od 0 do 100%.</FieldHint>
            </div>
            {renderReasonFields(form, setForm)}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Anuluj
            </Button>
            <Button onClick={handleCreate} disabled={saving}>
              Zapisz ocenę
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editRow} onOpenChange={(open) => !open && setEditRow(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edytuj ocenę ucznia</DialogTitle>
            <DialogDescription>
              Możesz zmienić dane oceny, dopóki administrator nie prześle jej do rodzica.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Uczeń</Label>
              <Select
                value={editForm.studentId}
                onValueChange={(value) => handleStudentChange(value, 'edit')}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Wybierz ucznia z aktywnych przypisań" />
                </SelectTrigger>
                <SelectContent>
                  {students.map((student) => (
                    <SelectItem key={student.id} value={student.id}>
                      {student.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldHint>Ocena zostanie powiązana z wybranym uczniem z Twojej listy.</FieldHint>
            </div>
            <div className="space-y-2">
              <Label>Przedmiot nauczania</Label>
              <Select
                value={editForm.assignmentId}
                onValueChange={(value) => setEditForm((prev) => ({ ...prev, assignmentId: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Wybierz przedmiot (opcjonalnie)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Bez wskazania przedmiotu</SelectItem>
                  {editSubjectOptions.map((option) => (
                    <SelectItem key={option.assignmentId} value={option.assignmentId}>
                      {option.subjectName || 'Przedmiot'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldHint>Opcjonalnie — pomaga wskazać, którego przedmiotu dotyczy ocena.</FieldHint>
            </div>
            <div className="space-y-2">
              <Label>Wynik procentowy</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={editForm.scorePercent}
                onChange={(e) => setEditForm((prev) => ({ ...prev, scorePercent: e.target.value }))}
                placeholder="Np. 78"
              />
              <FieldHint>Podaj wynik w skali od 0 do 100%.</FieldHint>
            </div>
            {renderReasonFields(editForm, setEditForm)}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditRow(null)}>
              Anuluj
            </Button>
            <Button onClick={handleUpdate} disabled={saving}>
              Zapisz zmiany
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Usunąć ocenę?"
        description="Wpis zniknie z listy. Administrator nie będzie mógł go wysłać."
        confirmText="Usuń"
        onConfirm={handleDelete}
      />
    </div>
  )
}
