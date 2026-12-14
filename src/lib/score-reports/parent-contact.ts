export type ParentContact = {
  parentName: string
  parentEmail: string | null
  parentPhone: string | null
}

type LinkedParent = {
  first_name: string
  last_name: string
  email: string | null
  phone: string | null
}

type StudentParentRow = {
  is_primary: boolean
  parents: LinkedParent | LinkedParent[] | null
}

function unwrapParent(parent: LinkedParent | LinkedParent[] | null): LinkedParent | null {
  if (!parent) return null
  return Array.isArray(parent) ? parent[0] ?? null : parent
}

function hasContact(parent: LinkedParent): boolean {
  return !!(parent.email?.trim() || parent.phone?.trim())
}

export function resolveParentContact(student: {
  parent_email?: string | null
  parent_phone?: string | null
  student_parents?: StudentParentRow[] | null
}): ParentContact {
  const rows = student.student_parents ?? []
  const parents = rows
    .map((row) => ({
      is_primary: row.is_primary,
      parent: unwrapParent(row.parents),
    }))
    .filter((row): row is { is_primary: boolean; parent: LinkedParent } => !!row.parent)

  const primaryWithContact = parents.find((p) => p.is_primary && hasContact(p.parent))
  const anyWithContact = parents.find((p) => hasContact(p.parent))
  const selected = primaryWithContact ?? anyWithContact

  if (selected) {
    return {
      parentName: `${selected.parent.first_name} ${selected.parent.last_name}`.trim() || 'Rodzic',
      parentEmail: selected.parent.email?.trim() || student.parent_email?.trim() || null,
      parentPhone: selected.parent.phone?.trim() || student.parent_phone?.trim() || null,
    }
  }

  return {
    parentName: 'Rodzic',
    parentEmail: student.parent_email?.trim() || null,
    parentPhone: student.parent_phone?.trim() || null,
  }
}

export function parentHasChannel(
  contact: ParentContact,
  channel: 'email' | 'sms' | 'both'
): { ok: boolean; error?: string } {
  const hasEmail = !!contact.parentEmail
  const hasPhone = !!contact.parentPhone

  if (channel === 'email' && !hasEmail) {
    return { ok: false, error: 'Rodzic nie ma adresu e-mail' }
  }
  if (channel === 'sms' && !hasPhone) {
    return { ok: false, error: 'Rodzic nie ma numeru telefonu' }
  }
  if (channel === 'both' && !hasEmail && !hasPhone) {
    return { ok: false, error: 'Rodzic nie ma e-maila ani telefonu' }
  }
  return { ok: true }
}
