-- Migration 060: student percentage score reports (tutor -> admin -> parent)

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum
    WHERE enumlabel = 'student_score_submitted'
      AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'notification_type')
  ) THEN
    ALTER TYPE notification_type ADD VALUE 'student_score_submitted';
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.student_score_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  tutor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assignment_id UUID REFERENCES public.student_assignments(id) ON DELETE SET NULL,
  score_percent INTEGER NOT NULL CHECK (score_percent >= 0 AND score_percent <= 100),
  description TEXT NOT NULL CHECK (char_length(btrim(description)) > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent')),
  sent_at TIMESTAMPTZ,
  sent_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  sent_channel TEXT CHECK (sent_channel IS NULL OR sent_channel IN ('email', 'sms', 'both')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_score_reports_student_id
  ON public.student_score_reports (student_id);
CREATE INDEX IF NOT EXISTS idx_student_score_reports_tutor_id
  ON public.student_score_reports (tutor_id);
CREATE INDEX IF NOT EXISTS idx_student_score_reports_status
  ON public.student_score_reports (status);
CREATE INDEX IF NOT EXISTS idx_student_score_reports_created_at
  ON public.student_score_reports (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_score_reports_assignment_id
  ON public.student_score_reports (assignment_id);
CREATE INDEX IF NOT EXISTS idx_student_score_reports_sent_by
  ON public.student_score_reports (sent_by);

DROP TRIGGER IF EXISTS update_student_score_reports_updated_at ON public.student_score_reports;
CREATE TRIGGER update_student_score_reports_updated_at
  BEFORE UPDATE ON public.student_score_reports
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE public.student_score_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything with student_score_reports"
  ON public.student_score_reports
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (select auth.uid())
        AND profiles.role = 'admin'::user_role
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (select auth.uid())
        AND profiles.role = 'admin'::user_role
    )
  );

CREATE POLICY "Tutors can view their own student_score_reports"
  ON public.student_score_reports
  FOR SELECT
  TO authenticated
  USING (
    tutor_id = (select auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (select auth.uid())
        AND profiles.role = 'tutor'::user_role
    )
  );

CREATE POLICY "Tutors can insert their own student_score_reports"
  ON public.student_score_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tutor_id = (select auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (select auth.uid())
        AND profiles.role = 'tutor'::user_role
    )
    AND EXISTS (
      SELECT 1 FROM public.student_assignments sa
      WHERE sa.student_id = student_score_reports.student_id
        AND sa.tutor_id = (select auth.uid())
        AND sa.status = 'active'::assignment_status
        AND (
          student_score_reports.assignment_id IS NULL
          OR sa.id = student_score_reports.assignment_id
        )
    )
  );

CREATE POLICY "Tutors can update their pending student_score_reports"
  ON public.student_score_reports
  FOR UPDATE
  TO authenticated
  USING (
    tutor_id = (select auth.uid())
    AND status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (select auth.uid())
        AND profiles.role = 'tutor'::user_role
    )
  )
  WITH CHECK (
    tutor_id = (select auth.uid())
    AND status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (select auth.uid())
        AND profiles.role = 'tutor'::user_role
    )
  );

CREATE POLICY "Tutors can delete their pending student_score_reports"
  ON public.student_score_reports
  FOR DELETE
  TO authenticated
  USING (
    tutor_id = (select auth.uid())
    AND status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (select auth.uid())
        AND profiles.role = 'tutor'::user_role
    )
  );

REVOKE ALL ON TABLE public.student_score_reports FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.student_score_reports TO authenticated;
GRANT ALL ON TABLE public.student_score_reports TO service_role;
