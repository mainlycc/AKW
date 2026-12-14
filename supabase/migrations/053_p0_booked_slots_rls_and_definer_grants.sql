-- P0 security: enable RLS on booked_slots + restore admin/tutor policies,
-- revoke anon EXECUTE on sensitive SECURITY DEFINER functions.

-- ---------------------------------------------------------------------------
-- 1) booked_slots: enable RLS and restore missing authenticated policies
-- ---------------------------------------------------------------------------
ALTER TABLE public.booked_slots ENABLE ROW LEVEL SECURITY;

-- Keep existing anon read policy from 017:
--   "Anonymous users can view booked slots" (status = 'booked')

DROP POLICY IF EXISTS booked_slots_select ON public.booked_slots;
DROP POLICY IF EXISTS booked_slots_insert ON public.booked_slots;
DROP POLICY IF EXISTS booked_slots_update ON public.booked_slots;
DROP POLICY IF EXISTS booked_slots_delete ON public.booked_slots;
DROP POLICY IF EXISTS "Admins and tutors can select booked_slots" ON public.booked_slots;
DROP POLICY IF EXISTS "Admins and tutors can insert booked_slots" ON public.booked_slots;
DROP POLICY IF EXISTS "Admins and tutors can update booked_slots" ON public.booked_slots;
DROP POLICY IF EXISTS "Admins and tutors can delete booked_slots" ON public.booked_slots;

CREATE POLICY "Admins and tutors can select booked_slots"
ON public.booked_slots
FOR SELECT
TO authenticated
USING (
  tutor_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'::public.user_role
  )
);

CREATE POLICY "Admins and tutors can insert booked_slots"
ON public.booked_slots
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'::public.user_role
  )
  OR (
    tutor_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.student_assignments sa
      WHERE sa.id = student_assignment_id
        AND sa.tutor_id = (SELECT auth.uid())
        AND sa.status = 'active'::public.assignment_status
    )
  )
);

CREATE POLICY "Admins and tutors can update booked_slots"
ON public.booked_slots
FOR UPDATE
TO authenticated
USING (
  tutor_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'::public.user_role
  )
)
WITH CHECK (
  tutor_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'::public.user_role
  )
);

CREATE POLICY "Admins and tutors can delete booked_slots"
ON public.booked_slots
FOR DELETE
TO authenticated
USING (
  tutor_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'::public.user_role
  )
);

-- ---------------------------------------------------------------------------
-- 2) SECURITY DEFINER: revoke anon / PUBLIC, re-grant intentionally
-- ---------------------------------------------------------------------------

-- Invitation accept during signup (anon + authenticated) — intentional
REVOKE ALL ON FUNCTION public.accept_invitation_by_token(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_invitation_by_token(uuid) TO anon, authenticated;

-- Used by logged-in dashboard; not for anonymous RPC
REVOKE ALL ON FUNCTION public.calculate_student_billing(uuid, integer, integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.calculate_student_billing(uuid, integer, integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.calculate_student_billing(uuid, integer, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.check_and_notify_pending_sessions() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.check_and_notify_pending_sessions() FROM anon;
GRANT EXECUTE ON FUNCTION public.check_and_notify_pending_sessions() TO authenticated;

REVOKE ALL ON FUNCTION public.create_notification(uuid, public.notification_type, text, text, jsonb) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_notification(uuid, public.notification_type, text, text, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_notification(uuid, public.notification_type, text, text, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.create_session_confirmation_notifications() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_session_confirmation_notifications() FROM anon;
GRANT EXECUTE ON FUNCTION public.create_session_confirmation_notifications() TO authenticated;

REVOKE ALL ON FUNCTION public.get_unread_notifications_count(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_unread_notifications_count(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_unread_notifications_count(uuid) TO authenticated;

-- Public booking uses service role; keep authenticated for flexibility, no anon
REVOKE ALL ON FUNCTION public.is_tutor_slot_available(uuid, date, time without time zone, time without time zone) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_tutor_slot_available(uuid, date, time without time zone, time without time zone) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_tutor_slot_available(uuid, date, time without time zone, time without time zone) TO authenticated;

-- Payments linking — authenticated only (as original migration intended)
REVOKE ALL ON FUNCTION public.link_payu_payment(text, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.link_payu_payment(text, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.link_payu_payment(text, uuid) TO authenticated;

-- Auth trigger helper — must not be callable via Data API
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;
