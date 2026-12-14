-- Follow-up to 053: explicit REVOKE EXECUTE FROM anon
-- (REVOKE FROM PUBLIC alone left prior anon grants intact)

REVOKE EXECUTE ON FUNCTION public.calculate_student_billing(uuid, integer, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.check_and_notify_pending_sessions() FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_notification(uuid, public.notification_type, text, text, jsonb) FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_session_confirmation_notifications() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_unread_notifications_count(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_tutor_slot_available(uuid, date, time without time zone, time without time zone) FROM anon;
REVOKE EXECUTE ON FUNCTION public.link_payu_payment(text, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;

-- accept_invitation_by_token stays executable by anon (signup flow).
