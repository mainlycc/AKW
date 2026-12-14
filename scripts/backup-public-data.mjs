/**
 * Logical backup of all public.* tables via Supabase service role.
 * Usage: node --env-file=.env.local scripts/backup-public-data.mjs
 */
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs/promises";
import path from "node:path";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const TABLES = [
  "billing_periods",
  "booked_slots",
  "declaration_billings",
  "monthly_declaration_entries",
  "monthly_declarations",
  "monthly_report_entries",
  "monthly_reports",
  "notifications",
  "parents",
  "payment_reminders",
  "payments",
  "payu_payments",
  "profiles",
  "public_booking_requests",
  "student_assignments",
  "student_billings",
  "student_notes",
  "student_parents",
  "student_subjects",
  "students",
  "subject_levels",
  "subjects",
  "support_events",
  "system_settings",
  "tutor_availability_slots",
  "tutor_availability_templates",
  "tutor_invitations",
  "tutor_subject_levels",
  "tutoring_sessions",
];

const PAGE = 1000;
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const outDir = path.resolve(
  process.cwd(),
  "backups",
  `akademiawiedzy_${stamp}`
);

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function dumpTable(table) {
  const rows = [];
  let from = 0;
  for (;;) {
    const to = from + PAGE - 1;
    const { data, error } = await supabase.from(table).select("*").range(from, to);
    if (error) throw new Error(`${table}: ${error.message}`);
    if (!data?.length) break;
    rows.push(...data);
    if (data.length < PAGE) break;
    from += PAGE;
  }
  const file = path.join(outDir, "data", `${table}.json`);
  await fs.writeFile(file, JSON.stringify(rows, null, 2), "utf8");
  return rows.length;
}

async function main() {
  await fs.mkdir(path.join(outDir, "data"), { recursive: true });
  const summary = {
    project_url: url,
    created_at: new Date().toISOString(),
    schema: "public",
    tables: {},
    total_rows: 0,
  };

  console.log(`Backup → ${outDir}`);
  for (const table of TABLES) {
    process.stdout.write(`  ${table} ... `);
    const count = await dumpTable(table);
    summary.tables[table] = count;
    summary.total_rows += count;
    console.log(`${count} rows`);
  }

  await fs.writeFile(
    path.join(outDir, "manifest.json"),
    JSON.stringify(summary, null, 2),
    "utf8"
  );
  await fs.writeFile(
    path.join(outDir, "README.md"),
    [
      "# Backup danych public (AkademiaWiedzy)",
      "",
      `- Utworzono: ${summary.created_at}`,
      `- Projekt: ${url}`,
      `- Tabele: ${TABLES.length}`,
      `- Wiersze łącznie: ${summary.total_rows}`,
      "",
      "Format: JSON (jeden plik na tabelę w `data/`).",
      "To kopia logiczna danych — nie pełny `pg_dump` (brak DDL/auth/storage).",
      "Przywracanie: świadomy upsert/insert z service role, z zachowaniem FK.",
      "",
    ].join("\n"),
    "utf8"
  );

  console.log(`Done. total_rows=${summary.total_rows}`);
  console.log(outDir);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
