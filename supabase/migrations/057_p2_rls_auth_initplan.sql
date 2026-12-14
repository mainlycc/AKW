-- P2: wrap auth.* in (select ...) for RLS initplan

DROP POLICY IF EXISTS "Admins can do everything with billing_periods" ON public.billing_periods;
CREATE POLICY "Admins can do everything with billing_periods" ON public.billing_periods
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can do everything with declaration_billings" ON public.declaration_billings;
CREATE POLICY "Admins can do everything with declaration_billings" ON public.declaration_billings
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Tutors can view their own declaration billings" ON public.declaration_billings;
CREATE POLICY "Tutors can view their own declaration billings" ON public.declaration_billings
FOR SELECT
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'tutor'::user_role)))));

DROP POLICY IF EXISTS "Admins can do everything with monthly_declaration_entries" ON public.monthly_declaration_entries;
CREATE POLICY "Admins can do everything with monthly_declaration_entries" ON public.monthly_declaration_entries
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Tutors can manage entries in their own declarations" ON public.monthly_declaration_entries;
CREATE POLICY "Tutors can manage entries in their own declarations" ON public.monthly_declaration_entries
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM monthly_declarations md
  WHERE ((md.id = monthly_declaration_entries.declaration_id) AND (md.tutor_id = (select auth.uid())) AND (EXISTS ( SELECT 1
           FROM profiles
          WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'tutor'::user_role))))))))
WITH CHECK ((EXISTS ( SELECT 1
   FROM monthly_declarations md
  WHERE ((md.id = monthly_declaration_entries.declaration_id) AND (md.tutor_id = (select auth.uid())) AND (EXISTS ( SELECT 1
           FROM profiles
          WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'tutor'::user_role))))))));

DROP POLICY IF EXISTS "Admins can do everything with monthly_declarations" ON public.monthly_declarations;
CREATE POLICY "Admins can do everything with monthly_declarations" ON public.monthly_declarations
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Tutors can manage their own declarations" ON public.monthly_declarations;
CREATE POLICY "Tutors can manage their own declarations" ON public.monthly_declarations
FOR ALL
TO authenticated
USING (((tutor_id = (select auth.uid())) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'tutor'::user_role))))))
WITH CHECK (((tutor_id = (select auth.uid())) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'tutor'::user_role))))));

DROP POLICY IF EXISTS "Admins can do everything with monthly_report_entries" ON public.monthly_report_entries;
CREATE POLICY "Admins can do everything with monthly_report_entries" ON public.monthly_report_entries
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Tutors can manage entries in their own reports" ON public.monthly_report_entries;
CREATE POLICY "Tutors can manage entries in their own reports" ON public.monthly_report_entries
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM monthly_reports mr
  WHERE ((mr.id = monthly_report_entries.report_id) AND (mr.tutor_id = (select auth.uid()))))))
WITH CHECK ((EXISTS ( SELECT 1
   FROM monthly_reports mr
  WHERE ((mr.id = monthly_report_entries.report_id) AND (mr.tutor_id = (select auth.uid()))))));

DROP POLICY IF EXISTS "Admins can do everything with monthly_reports" ON public.monthly_reports;
CREATE POLICY "Admins can do everything with monthly_reports" ON public.monthly_reports
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Tutors can manage their own reports" ON public.monthly_reports;
CREATE POLICY "Tutors can manage their own reports" ON public.monthly_reports
FOR ALL
TO authenticated
USING ((tutor_id = (select auth.uid())))
WITH CHECK ((tutor_id = (select auth.uid())));

DROP POLICY IF EXISTS "Users can delete own notifications" ON public.notifications;
CREATE POLICY "Users can delete own notifications" ON public.notifications
FOR DELETE
TO public
USING ((user_id = (select auth.uid())));

DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
CREATE POLICY "Users can update own notifications" ON public.notifications
FOR UPDATE
TO public
USING ((user_id = (select auth.uid())));

DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
CREATE POLICY "Users can view own notifications" ON public.notifications
FOR SELECT
TO public
USING ((user_id = (select auth.uid())));

DROP POLICY IF EXISTS "Admins can do everything with parents" ON public.parents;
CREATE POLICY "Admins can do everything with parents" ON public.parents
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))))
WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Tutors can view parents of their students" ON public.parents;
CREATE POLICY "Tutors can view parents of their students" ON public.parents
FOR SELECT
TO authenticated
USING (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'tutor'::user_role)))) AND (EXISTS ( SELECT 1
   FROM (student_parents sp
     JOIN student_assignments sa ON ((sa.student_id = sp.student_id)))
  WHERE ((sp.parent_id = parents.id) AND (sa.tutor_id = (select auth.uid())) AND (sa.status = 'active'::assignment_status))))));

DROP POLICY IF EXISTS "Admins can do everything with payment_reminders" ON public.payment_reminders;
CREATE POLICY "Admins can do everything with payment_reminders" ON public.payment_reminders
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can do everything with payments" ON public.payments;
CREATE POLICY "Admins can do everything with payments" ON public.payments
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can do everything with payu_payments" ON public.payu_payments;
CREATE POLICY "Admins can do everything with payu_payments" ON public.payu_payments
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can delete profiles" ON public.profiles;
CREATE POLICY "Admins can delete profiles" ON public.profiles
FOR DELETE
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles profiles_1
  WHERE ((profiles_1.id = (select auth.uid())) AND (profiles_1.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can update profiles" ON public.profiles;
CREATE POLICY "Admins can update profiles" ON public.profiles
FOR UPDATE
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles profiles_1
  WHERE ((profiles_1.id = (select auth.uid())) AND (profiles_1.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
FOR UPDATE
TO public
USING (((select auth.uid()) = id));

DROP POLICY IF EXISTS "Admins can manage booking requests" ON public.public_booking_requests;
CREATE POLICY "Admins can manage booking requests" ON public.public_booking_requests
FOR ALL
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))))
WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Anonymous users can create booking requests" ON public.public_booking_requests;
CREATE POLICY "Anonymous users can create booking requests" ON public.public_booking_requests
FOR INSERT
TO public
WITH CHECK (((select auth.role()) = 'anon'::text));

DROP POLICY IF EXISTS "Tutors can view own booking requests" ON public.public_booking_requests;
CREATE POLICY "Tutors can view own booking requests" ON public.public_booking_requests
FOR SELECT
TO public
USING (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'tutor'::user_role)))) AND (tutor_id = (select auth.uid()))));

DROP POLICY IF EXISTS "Admins can insert assignments" ON public.student_assignments;
CREATE POLICY "Admins can insert assignments" ON public.student_assignments
FOR INSERT
TO public
WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can update assignments" ON public.student_assignments;
CREATE POLICY "Admins can update assignments" ON public.student_assignments
FOR UPDATE
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Tutors can insert assignments for their students" ON public.student_assignments;
CREATE POLICY "Tutors can insert assignments for their students" ON public.student_assignments
FOR INSERT
TO authenticated
WITH CHECK (((tutor_id = (select auth.uid())) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'tutor'::user_role))))));

DROP POLICY IF EXISTS "Users can view relevant assignments" ON public.student_assignments;
CREATE POLICY "Users can view relevant assignments" ON public.student_assignments
FOR SELECT
TO public
USING (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))) OR (tutor_id = (select auth.uid()))));

DROP POLICY IF EXISTS "Admins can do everything with student_billings" ON public.student_billings;
CREATE POLICY "Admins can do everything with student_billings" ON public.student_billings
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can do everything with student_notes" ON public.student_notes;
CREATE POLICY "Admins can do everything with student_notes" ON public.student_notes
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Tutors can create notes for their students" ON public.student_notes;
CREATE POLICY "Tutors can create notes for their students" ON public.student_notes
FOR INSERT
TO authenticated
WITH CHECK (((created_by = (select auth.uid())) AND (EXISTS ( SELECT 1
   FROM student_assignments sa
  WHERE ((sa.student_id = student_notes.student_id) AND (sa.tutor_id = (select auth.uid())) AND (sa.status = 'active'::assignment_status))))));

DROP POLICY IF EXISTS "Tutors can view notes for their students" ON public.student_notes;
CREATE POLICY "Tutors can view notes for their students" ON public.student_notes
FOR SELECT
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM student_assignments sa
  WHERE ((sa.student_id = student_notes.student_id) AND (sa.tutor_id = (select auth.uid())) AND (sa.status = 'active'::assignment_status)))));

DROP POLICY IF EXISTS "Admins can do everything with student_parents" ON public.student_parents;
CREATE POLICY "Admins can do everything with student_parents" ON public.student_parents
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))))
WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Tutors can view their students' parents" ON public.student_parents;
CREATE POLICY "Tutors can view their students' parents" ON public.student_parents
FOR SELECT
TO authenticated
USING (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'tutor'::user_role)))) AND (EXISTS ( SELECT 1
   FROM student_assignments sa
  WHERE ((sa.student_id = student_parents.student_id) AND (sa.tutor_id = (select auth.uid())) AND (sa.status = 'active'::assignment_status))))));

DROP POLICY IF EXISTS "Admins can do everything with student_subjects" ON public.student_subjects;
CREATE POLICY "Admins can do everything with student_subjects" ON public.student_subjects
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Tutors can insert subjects for new students" ON public.student_subjects;
CREATE POLICY "Tutors can insert subjects for new students" ON public.student_subjects
FOR INSERT
TO authenticated
WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'tutor'::user_role)))));

DROP POLICY IF EXISTS "Tutors can view their students' subjects" ON public.student_subjects;
CREATE POLICY "Tutors can view their students' subjects" ON public.student_subjects
FOR SELECT
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM student_assignments sa
  WHERE ((sa.student_id = student_subjects.student_id) AND (sa.tutor_id = (select auth.uid())) AND (sa.status = 'active'::assignment_status)))));

DROP POLICY IF EXISTS "Admins can delete students" ON public.students;
CREATE POLICY "Admins can delete students" ON public.students
FOR DELETE
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can insert students" ON public.students;
CREATE POLICY "Admins can insert students" ON public.students
FOR INSERT
TO public
WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can update students" ON public.students;
CREATE POLICY "Admins can update students" ON public.students
FOR UPDATE
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Authenticated users can view students" ON public.students;
CREATE POLICY "Authenticated users can view students" ON public.students
FOR SELECT
TO public
USING (((select auth.role()) = 'authenticated'::text));

DROP POLICY IF EXISTS "Tutors can delete their assigned students" ON public.students;
CREATE POLICY "Tutors can delete their assigned students" ON public.students
FOR DELETE
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM student_assignments sa
  WHERE ((sa.student_id = students.id) AND (sa.tutor_id = (select auth.uid())) AND (sa.status = 'active'::assignment_status)))));

DROP POLICY IF EXISTS "Tutors can insert students" ON public.students;
CREATE POLICY "Tutors can insert students" ON public.students
FOR INSERT
TO authenticated
WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'tutor'::user_role)))));

DROP POLICY IF EXISTS "Tutors can update their assigned students" ON public.students;
CREATE POLICY "Tutors can update their assigned students" ON public.students
FOR UPDATE
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM student_assignments sa
  WHERE ((sa.student_id = students.id) AND (sa.tutor_id = (select auth.uid())) AND (sa.status = 'active'::assignment_status)))));

DROP POLICY IF EXISTS "Admins can delete subject levels" ON public.subject_levels;
CREATE POLICY "Admins can delete subject levels" ON public.subject_levels
FOR DELETE
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can insert subject levels" ON public.subject_levels;
CREATE POLICY "Admins can insert subject levels" ON public.subject_levels
FOR INSERT
TO public
WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can update subject levels" ON public.subject_levels;
CREATE POLICY "Admins can update subject levels" ON public.subject_levels
FOR UPDATE
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Authenticated users can view subject levels" ON public.subject_levels;
CREATE POLICY "Authenticated users can view subject levels" ON public.subject_levels
FOR SELECT
TO public
USING (((select auth.role()) = 'authenticated'::text));

DROP POLICY IF EXISTS "Admins can delete subjects" ON public.subjects;
CREATE POLICY "Admins can delete subjects" ON public.subjects
FOR DELETE
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can insert subjects" ON public.subjects;
CREATE POLICY "Admins can insert subjects" ON public.subjects
FOR INSERT
TO public
WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can update subjects" ON public.subjects;
CREATE POLICY "Admins can update subjects" ON public.subjects
FOR UPDATE
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Authenticated users can view subjects" ON public.subjects;
CREATE POLICY "Authenticated users can view subjects" ON public.subjects
FOR SELECT
TO public
USING (((select auth.role()) = 'authenticated'::text));

DROP POLICY IF EXISTS "Admins can view all support events" ON public.support_events;
CREATE POLICY "Admins can view all support events" ON public.support_events
FOR SELECT
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Users can insert own support events" ON public.support_events;
CREATE POLICY "Users can insert own support events" ON public.support_events
FOR INSERT
TO public
WITH CHECK ((actor_user_id = (select auth.uid())));

DROP POLICY IF EXISTS "Users can view own support events" ON public.support_events;
CREATE POLICY "Users can view own support events" ON public.support_events
FOR SELECT
TO public
USING ((actor_user_id = (select auth.uid())));

DROP POLICY IF EXISTS "Admins can do everything with system_settings" ON public.system_settings;
CREATE POLICY "Admins can do everything with system_settings" ON public.system_settings
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))))
WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can view all slots" ON public.tutor_availability_slots;
CREATE POLICY "Admins can view all slots" ON public.tutor_availability_slots
FOR SELECT
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Tutors can create own slots" ON public.tutor_availability_slots;
CREATE POLICY "Tutors can create own slots" ON public.tutor_availability_slots
FOR INSERT
TO public
WITH CHECK ((EXISTS ( SELECT 1
   FROM tutor_availability_templates
  WHERE ((tutor_availability_templates.id = tutor_availability_slots.template_id) AND (tutor_availability_templates.tutor_id = (select auth.uid()))))));

DROP POLICY IF EXISTS "Tutors can delete own slots" ON public.tutor_availability_slots;
CREATE POLICY "Tutors can delete own slots" ON public.tutor_availability_slots
FOR DELETE
TO public
USING ((EXISTS ( SELECT 1
   FROM tutor_availability_templates
  WHERE ((tutor_availability_templates.id = tutor_availability_slots.template_id) AND (tutor_availability_templates.tutor_id = (select auth.uid()))))));

DROP POLICY IF EXISTS "Tutors can view own slots" ON public.tutor_availability_slots;
CREATE POLICY "Tutors can view own slots" ON public.tutor_availability_slots
FOR SELECT
TO public
USING ((EXISTS ( SELECT 1
   FROM tutor_availability_templates
  WHERE ((tutor_availability_templates.id = tutor_availability_slots.template_id) AND (tutor_availability_templates.tutor_id = (select auth.uid()))))));

DROP POLICY IF EXISTS "Admins can view all templates" ON public.tutor_availability_templates;
CREATE POLICY "Admins can view all templates" ON public.tutor_availability_templates
FOR SELECT
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Tutors can create own templates" ON public.tutor_availability_templates;
CREATE POLICY "Tutors can create own templates" ON public.tutor_availability_templates
FOR INSERT
TO public
WITH CHECK ((tutor_id = (select auth.uid())));

DROP POLICY IF EXISTS "Tutors can update own templates" ON public.tutor_availability_templates;
CREATE POLICY "Tutors can update own templates" ON public.tutor_availability_templates
FOR UPDATE
TO public
USING ((tutor_id = (select auth.uid())));

DROP POLICY IF EXISTS "Tutors can view own templates" ON public.tutor_availability_templates;
CREATE POLICY "Tutors can view own templates" ON public.tutor_availability_templates
FOR SELECT
TO public
USING ((tutor_id = (select auth.uid())));

DROP POLICY IF EXISTS "Admins can create invitations" ON public.tutor_invitations;
CREATE POLICY "Admins can create invitations" ON public.tutor_invitations
FOR INSERT
TO public
WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can delete invitations" ON public.tutor_invitations;
CREATE POLICY "Admins can delete invitations" ON public.tutor_invitations
FOR DELETE
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can update invitations" ON public.tutor_invitations;
CREATE POLICY "Admins can update invitations" ON public.tutor_invitations
FOR UPDATE
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can view all invitations" ON public.tutor_invitations;
CREATE POLICY "Admins can view all invitations" ON public.tutor_invitations
FOR SELECT
TO public
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Admins can do everything with tutor_subject_levels" ON public.tutor_subject_levels;
CREATE POLICY "Admins can do everything with tutor_subject_levels" ON public.tutor_subject_levels
FOR ALL
TO authenticated
USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))));

DROP POLICY IF EXISTS "Tutors can manage their own subject levels" ON public.tutor_subject_levels;
CREATE POLICY "Tutors can manage their own subject levels" ON public.tutor_subject_levels
FOR ALL
TO authenticated
USING ((tutor_id = (select auth.uid())))
WITH CHECK ((tutor_id = (select auth.uid())));

DROP POLICY IF EXISTS "Admins and session creators can update sessions" ON public.tutoring_sessions;
CREATE POLICY "Admins and session creators can update sessions" ON public.tutoring_sessions
FOR UPDATE
TO public
USING (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))) OR (created_by = (select auth.uid()))));

DROP POLICY IF EXISTS "Admins and tutors can insert sessions" ON public.tutoring_sessions;
CREATE POLICY "Admins and tutors can insert sessions" ON public.tutoring_sessions
FOR INSERT
TO public
WITH CHECK (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))) OR ((tutor_id = (select auth.uid())) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'tutor'::user_role)))))));

DROP POLICY IF EXISTS "Users can view relevant sessions" ON public.tutoring_sessions;
CREATE POLICY "Users can view relevant sessions" ON public.tutoring_sessions
FOR SELECT
TO public
USING (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = 'admin'::user_role)))) OR (tutor_id = (select auth.uid()))));
