-- Architecture: tighten sources of truth (no table drops)
-- A1 booked_slot_id · A3 session identity sync · A2 subject sync · A4 parent backfill · A5 effective rates

-- =============================================================================
-- A1: link tutoring_sessions → booked_slots
-- =============================================================================
ALTER TABLE public.tutoring_sessions
  ADD COLUMN IF NOT EXISTS booked_slot_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tutoring_sessions_booked_slot_id_fkey'
  ) THEN
    ALTER TABLE public.tutoring_sessions
      ADD CONSTRAINT tutoring_sessions_booked_slot_id_fkey
      FOREIGN KEY (booked_slot_id) REFERENCES public.booked_slots(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tutoring_sessions_booked_slot_id
  ON public.tutoring_sessions (booked_slot_id);

COMMENT ON COLUMN public.tutoring_sessions.booked_slot_id IS
  'Nullable FK to cyclic booked_slots rule; NULL = one-off / manual session';

-- Heuristic backfill (assignment + weekday + start_time)
UPDATE public.tutoring_sessions ts
SET booked_slot_id = bs.id
FROM public.booked_slots bs
WHERE ts.booked_slot_id IS NULL
  AND ts.assignment_id = bs.student_assignment_id
  AND ts.tutor_id = bs.tutor_id
  AND EXTRACT(ISODOW FROM ts.session_date) = bs.weekday
  AND date_trunc('minute', (ts.session_date AT TIME ZONE 'UTC')::time)
      = date_trunc('minute', bs.start_time);

-- Generator: always set booked_slot_id; also attach id to existing matches
CREATE OR REPLACE FUNCTION public.generate_sessions_for_booked_slot(
  p_booked_slot_id uuid,
  p_start_date date DEFAULT CURRENT_DATE,
  p_end_date date DEFAULT (CURRENT_DATE + INTERVAL '3 months')
)
RETURNS integer
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_slot RECORD;
  v_assignment RECORD;
  v_current_date DATE;
  v_session_date TIMESTAMPTZ;
  v_duration_minutes INTEGER;
  v_sessions_created INTEGER := 0;
BEGIN
  SELECT
    bs.id,
    bs.tutor_id,
    bs.student_assignment_id,
    bs.weekday,
    bs.start_time,
    bs.end_time,
    bs.status,
    bs.created_by
  INTO v_slot
  FROM booked_slots bs
  WHERE bs.id = p_booked_slot_id
    AND bs.status = 'booked';

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  SELECT
    sa.student_id,
    sa.status AS assignment_status
  INTO v_assignment
  FROM student_assignments sa
  WHERE sa.id = v_slot.student_assignment_id;

  IF NOT FOUND OR v_assignment.assignment_status != 'active' THEN
    RETURN 0;
  END IF;

  v_duration_minutes := EXTRACT(EPOCH FROM (v_slot.end_time::TIME - v_slot.start_time::TIME)) / 60;
  v_current_date := get_next_weekday_date(v_slot.weekday, p_start_date);

  WHILE v_current_date <= p_end_date LOOP
    v_session_date := (v_current_date::DATE || ' ' || v_slot.start_time::TIME)::TIMESTAMPTZ;

    IF EXISTS (
      SELECT 1
      FROM tutoring_sessions
      WHERE assignment_id = v_slot.student_assignment_id
        AND session_date = v_session_date
    ) THEN
      UPDATE tutoring_sessions
      SET booked_slot_id = COALESCE(booked_slot_id, p_booked_slot_id)
      WHERE assignment_id = v_slot.student_assignment_id
        AND session_date = v_session_date
        AND booked_slot_id IS DISTINCT FROM p_booked_slot_id
        AND (booked_slot_id IS NULL OR booked_slot_id = p_booked_slot_id);
    ELSE
      INSERT INTO tutoring_sessions (
        assignment_id,
        tutor_id,
        student_id,
        session_date,
        duration_minutes,
        notes,
        status,
        created_by,
        booked_slot_id
      ) VALUES (
        v_slot.student_assignment_id,
        v_slot.tutor_id,
        v_assignment.student_id,
        v_session_date,
        v_duration_minutes,
        NULL,
        'scheduled',
        v_slot.created_by,
        p_booked_slot_id
      );
      v_sessions_created := v_sessions_created + 1;
    END IF;

    v_current_date := v_current_date + INTERVAL '7 days';
  END LOOP;

  RETURN v_sessions_created;
END;
$$;

-- Cancel future sessions primarily by booked_slot_id
CREATE OR REPLACE FUNCTION public.cancel_future_sessions_for_booked_slot(
  p_booked_slot_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_slot RECORD;
  v_cancelled_count INTEGER;
BEGIN
  SELECT
    bs.student_assignment_id,
    bs.weekday,
    bs.start_time
  INTO v_slot
  FROM booked_slots bs
  WHERE bs.id = p_booked_slot_id;

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  UPDATE tutoring_sessions
  SET status = 'cancelled'
  WHERE status = 'scheduled'
    AND session_date >= CURRENT_DATE
    AND (
      booked_slot_id = p_booked_slot_id
      OR (
        booked_slot_id IS NULL
        AND assignment_id = v_slot.student_assignment_id
        AND EXTRACT(DOW FROM session_date) = CASE
          WHEN v_slot.weekday = 7 THEN 0
          ELSE v_slot.weekday
        END
        AND date_trunc('minute', session_date::TIME) = date_trunc('minute', v_slot.start_time::TIME)
      )
    );

  GET DIAGNOSTICS v_cancelled_count = ROW_COUNT;
  RETURN v_cancelled_count;
END;
$$;

-- =============================================================================
-- A3: keep tutoring_sessions.tutor_id / student_id aligned with assignment
-- =============================================================================
CREATE OR REPLACE FUNCTION public.sync_session_identity_from_assignment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_tutor uuid;
  v_student uuid;
BEGIN
  SELECT sa.tutor_id, sa.student_id
  INTO v_tutor, v_student
  FROM public.student_assignments sa
  WHERE sa.id = NEW.assignment_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'student_assignment % not found', NEW.assignment_id;
  END IF;

  NEW.tutor_id := v_tutor;
  NEW.student_id := v_student;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_session_identity ON public.tutoring_sessions;
CREATE TRIGGER trg_sync_session_identity
  BEFORE INSERT OR UPDATE OF assignment_id, tutor_id, student_id
  ON public.tutoring_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_session_identity_from_assignment();

-- =============================================================================
-- A2: ensure active assignments appear in student_subjects (canonical write-through)
-- =============================================================================
INSERT INTO public.student_subjects (student_id, subject_id, subject_level_id)
SELECT DISTINCT sa.student_id, sa.subject_id, sa.subject_level_id
FROM public.student_assignments sa
WHERE sa.status = 'active'
  AND sa.subject_id IS NOT NULL
  AND sa.subject_level_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.student_subjects ss
    WHERE ss.student_id = sa.student_id
      AND ss.subject_level_id = sa.subject_level_id
  );

CREATE OR REPLACE FUNCTION public.ensure_student_subject_from_assignment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF NEW.status = 'active'
     AND NEW.subject_id IS NOT NULL
     AND NEW.subject_level_id IS NOT NULL THEN
    INSERT INTO public.student_subjects (student_id, subject_id, subject_level_id)
    SELECT NEW.student_id, NEW.subject_id, NEW.subject_level_id
    WHERE NOT EXISTS (
      SELECT 1 FROM public.student_subjects ss
      WHERE ss.student_id = NEW.student_id
        AND ss.subject_level_id = NEW.subject_level_id
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ensure_student_subject_from_assignment ON public.student_assignments;
CREATE TRIGGER trg_ensure_student_subject_from_assignment
  AFTER INSERT OR UPDATE OF status, subject_id, subject_level_id, student_id
  ON public.student_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.ensure_student_subject_from_assignment();

-- =============================================================================
-- A4: backfill parents + student_parents from inline students.parent_*
-- =============================================================================
CREATE OR REPLACE FUNCTION public.ensure_parent_link_for_student(
  p_student_id uuid,
  p_email text,
  p_phone text DEFAULT NULL,
  p_first_name text DEFAULT NULL,
  p_last_name text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_email text := nullif(lower(trim(p_email)), '');
  v_parent_id uuid;
BEGIN
  IF p_student_id IS NULL OR v_email IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT sp.parent_id INTO v_parent_id
  FROM public.student_parents sp
  JOIN public.parents p ON p.id = sp.parent_id
  WHERE sp.student_id = p_student_id
    AND lower(p.email) = v_email
  LIMIT 1;

  IF v_parent_id IS NULL THEN
    SELECT id INTO v_parent_id
    FROM public.parents
    WHERE lower(email) = v_email
    LIMIT 1;
  END IF;

  IF v_parent_id IS NULL THEN
    INSERT INTO public.parents (email, phone, first_name, last_name, parent_type)
    VALUES (
      v_email,
      nullif(trim(p_phone), ''),
      coalesce(nullif(trim(p_first_name), ''), split_part(v_email, '@', 1), 'Rodzic'),
      coalesce(nullif(trim(p_last_name), ''), 'Ucznia'),
      'other'::public.parent_type
    )
    RETURNING id INTO v_parent_id;
  ELSE
    UPDATE public.parents
    SET
      phone = COALESCE(nullif(trim(p_phone), ''), phone),
      first_name = COALESCE(nullif(trim(p_first_name), ''), first_name),
      last_name = COALESCE(nullif(trim(p_last_name), ''), last_name),
      updated_at = now()
    WHERE id = v_parent_id;
  END IF;

  INSERT INTO public.student_parents (student_id, parent_id)
  SELECT p_student_id, v_parent_id
  WHERE NOT EXISTS (
    SELECT 1 FROM public.student_parents sp
    WHERE sp.student_id = p_student_id AND sp.parent_id = v_parent_id
  );

  RETURN v_parent_id;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_parent_link_for_student(uuid, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_parent_link_for_student(uuid, text, text, text, text) TO authenticated;

-- One-time backfill from inline columns
SELECT public.ensure_parent_link_for_student(
  s.id,
  s.parent_email,
  s.parent_phone,
  NULL,
  NULL
)
FROM public.students s
WHERE coalesce(trim(s.parent_email), '') <> '';

-- =============================================================================
-- A5: effective rate helpers
-- =============================================================================
CREATE OR REPLACE FUNCTION public.get_effective_student_rate(p_student_id uuid)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_rate numeric;
  v_overridden boolean;
  v_level integer;
  v_key text;
  v_settings_val text;
BEGIN
  SELECT s.hourly_rate, coalesce(s.hourly_rate_is_overridden, false), coalesce(s.rate_level, 1)
  INTO v_rate, v_overridden, v_level
  FROM public.students s
  WHERE s.id = p_student_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_overridden AND v_rate IS NOT NULL THEN
    RETURN v_rate;
  END IF;

  v_key := CASE v_level
    WHEN 2 THEN 'default_student_rate_level_2'
    WHEN 3 THEN 'default_student_rate_level_3'
    ELSE 'default_student_rate_level_1'
  END;

  SELECT value INTO v_settings_val
  FROM public.system_settings
  WHERE key = v_key
  LIMIT 1;

  IF v_settings_val IS NULL AND v_key = 'default_student_rate_level_1' THEN
    SELECT value INTO v_settings_val
    FROM public.system_settings
    WHERE key = 'default_student_rate'
    LIMIT 1;
  END IF;

  IF v_settings_val IS NOT NULL THEN
    RETURN v_settings_val::numeric;
  END IF;

  RETURN coalesce(v_rate, 100);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_effective_tutor_rate(p_tutor_id uuid)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_rate numeric;
  v_settings_val text;
BEGIN
  SELECT p.hourly_rate INTO v_rate
  FROM public.profiles p
  WHERE p.id = p_tutor_id;

  IF v_rate IS NOT NULL THEN
    RETURN v_rate;
  END IF;

  SELECT value INTO v_settings_val
  FROM public.system_settings
  WHERE key = 'default_tutor_rate'
  LIMIT 1;

  IF v_settings_val IS NOT NULL THEN
    RETURN v_settings_val::numeric;
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.get_effective_student_rate(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_effective_tutor_rate(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_effective_student_rate(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_effective_tutor_rate(uuid) TO authenticated;
-- public booking / pricing may run as service role; anon needs student rate for quotes
GRANT EXECUTE ON FUNCTION public.get_effective_student_rate(uuid) TO anon;
