-- P1: pin search_path on public functions (security lint 0011)

ALTER FUNCTION public.accept_invitation_by_token(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.calculate_student_billing(uuid, integer, integer) SET search_path = public, pg_temp;
ALTER FUNCTION public.cancel_future_sessions_for_booked_slot(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.check_and_notify_pending_sessions() SET search_path = public, pg_temp;
ALTER FUNCTION public.create_notification(uuid, public.notification_type, text, text, jsonb) SET search_path = public, pg_temp;
ALTER FUNCTION public.create_session_confirmation_notifications() SET search_path = public, pg_temp;
ALTER FUNCTION public.deactivate_old_templates() SET search_path = public, pg_temp;
ALTER FUNCTION public.expire_old_invitations() SET search_path = public, pg_temp;
ALTER FUNCTION public.generate_sessions_for_all_booked_slots(date, date) SET search_path = public, pg_temp;
ALTER FUNCTION public.generate_sessions_for_booked_slot(uuid, date, date) SET search_path = public, pg_temp;
ALTER FUNCTION public.get_default_student_rate() SET search_path = public, pg_temp;
ALTER FUNCTION public.get_default_tutor_rate() SET search_path = public, pg_temp;
ALTER FUNCTION public.get_next_weekday_date(integer, date) SET search_path = public, pg_temp;
ALTER FUNCTION public.get_or_create_billing_period(integer, integer) SET search_path = public, pg_temp;
ALTER FUNCTION public.get_unread_notifications_count(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.handle_new_user() SET search_path = public, pg_temp;
ALTER FUNCTION public.is_tutor_slot_available(uuid, date, time without time zone, time without time zone) SET search_path = public, pg_temp;
ALTER FUNCTION public.link_payu_payment(text, uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.trigger_cancel_sessions_on_booked_slot_cancelled() SET search_path = public, pg_temp;
ALTER FUNCTION public.trigger_generate_sessions_on_booked_slot() SET search_path = public, pg_temp;
ALTER FUNCTION public.update_billing_after_payment() SET search_path = public, pg_temp;
ALTER FUNCTION public.update_billing_after_payment_delete() SET search_path = public, pg_temp;
ALTER FUNCTION public.update_updated_at_column() SET search_path = public, pg_temp;
