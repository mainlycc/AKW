-- P2: covering indexes for unindexed foreign keys
CREATE INDEX IF NOT EXISTS idx_booked_slots_created_by ON public.booked_slots (created_by);
CREATE INDEX IF NOT EXISTS idx_booked_slots_student_assignment_id ON public.booked_slots (student_assignment_id);
CREATE INDEX IF NOT EXISTS idx_monthly_declarations_approved_by ON public.monthly_declarations (approved_by);
CREATE INDEX IF NOT EXISTS idx_monthly_reports_approved_by ON public.monthly_reports (approved_by);
CREATE INDEX IF NOT EXISTS idx_payments_created_by ON public.payments (created_by);
CREATE INDEX IF NOT EXISTS idx_public_booking_requests_assignment_id ON public.public_booking_requests (assignment_id);
CREATE INDEX IF NOT EXISTS idx_public_booking_requests_booked_slot_id ON public.public_booking_requests (booked_slot_id);
CREATE INDEX IF NOT EXISTS idx_public_booking_requests_student_id ON public.public_booking_requests (student_id);
CREATE INDEX IF NOT EXISTS idx_student_assignments_assigned_by ON public.student_assignments (assigned_by);
CREATE INDEX IF NOT EXISTS idx_student_assignments_subject_id ON public.student_assignments (subject_id);
CREATE INDEX IF NOT EXISTS idx_student_assignments_subject_level_id ON public.student_assignments (subject_level_id);
CREATE INDEX IF NOT EXISTS idx_student_notes_created_by ON public.student_notes (created_by);
CREATE INDEX IF NOT EXISTS idx_student_parents_parent_id ON public.student_parents (parent_id);
CREATE INDEX IF NOT EXISTS idx_student_subjects_subject_level_id ON public.student_subjects (subject_level_id);
CREATE INDEX IF NOT EXISTS idx_tutor_invitations_created_by ON public.tutor_invitations (created_by);
CREATE INDEX IF NOT EXISTS idx_tutor_subject_levels_subject_level_id ON public.tutor_subject_levels (subject_level_id);
CREATE INDEX IF NOT EXISTS idx_tutoring_sessions_created_by ON public.tutoring_sessions (created_by);
