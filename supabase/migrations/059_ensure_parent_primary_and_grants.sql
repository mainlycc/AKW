-- Ensure first parent link is marked primary; grant RPC to service_role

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
  v_existing_links integer;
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

  SELECT count(*) INTO v_existing_links
  FROM public.student_parents
  WHERE student_id = p_student_id;

  INSERT INTO public.student_parents (student_id, parent_id, is_primary)
  SELECT p_student_id, v_parent_id, (v_existing_links = 0)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.student_parents sp
    WHERE sp.student_id = p_student_id AND sp.parent_id = v_parent_id
  );

  RETURN v_parent_id;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_parent_link_for_student(uuid, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_parent_link_for_student(uuid, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_parent_link_for_student(uuid, text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_effective_student_rate(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_effective_tutor_rate(uuid) TO service_role;
