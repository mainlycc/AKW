/**
 * Full logical pg_dump via Docker postgres:17 client.
 * Reads password from .env.local (SUPABASE_DB_PASSWORD / supabase_password / supbase_pasword).
 *
 * Usage: node --env-file=.env.local scripts/backup-pg-dump.mjs
 */
import { spawn } from "node:child_process";
import dns from "node:dns/promises";
import fs from "node:fs/promises";
import path from "node:path";

const projectRef = "tefkoqydnfqcnzffojme";
// Direct db.*.supabase.co is IPv6-only on this project; use session pooler (IPv4).
const host = process.env.SUPABASE_DB_HOST || "aws-1-us-east-2.pooler.supabase.com";
const port = process.env.SUPABASE_DB_PORT || "5432";
const user = process.env.SUPABASE_DB_USER || `postgres.${projectRef}`;
const database = "postgres";

const password =
  process.env.SUPABASE_DB_PASSWORD ||
  process.env.supabase_password ||
  process.env.SUPABASE_PASSWORD ||
  process.env.supbase_pasword ||
  process.env.supabase_pasword;

if (!password) {
  console.error(
    "Brak hasła DB. Dodaj SUPABASE_DB_PASSWORD (albo popraw istniejącą nazwę) do .env.local"
  );
  process.exit(1);
}

const { address: ipv4 } = await dns.lookup(host, { family: 4 });
if (!ipv4) {
  console.error(`Nie udało się rozwiązać IPv4 dla ${host}`);
  process.exit(1);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const outDir = path.resolve(process.cwd(), "backups", `akademiawiedzy_pgdump_${stamp}`);
await fs.mkdir(outDir, { recursive: true });

const dumps = [
  {
    name: "full.dump",
    args: ["-Fc", "--no-owner", "--no-acl", "-f", `/backup/full.dump`],
  },
  {
    name: "data_only.sql",
    args: [
      "--data-only",
      "--no-owner",
      "--no-acl",
      "--column-inserts",
      "-f",
      `/backup/data_only.sql`,
    ],
  },
  {
    name: "schema_only.sql",
    args: ["--schema-only", "--no-owner", "--no-acl", "-f", `/backup/schema_only.sql`],
  },
];

function runPgDump(extraArgs) {
  return new Promise((resolve, reject) => {
    const dockerArgs = [
      "run",
      "--rm",
      "--add-host",
      `${host}:${ipv4}`,
      "-e",
      `PGPASSWORD=${password}`,
      "-e",
      "PGSSLMODE=require",
      "-v",
      `${outDir}:/backup`,
      "postgres:17",
      "pg_dump",
      `-h`,
      host,
      `-p`,
      port,
      `-U`,
      user,
      `-d`,
      database,
      ...extraArgs,
    ];
    const child = spawn("docker", dockerArgs, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (b) => {
      stderr += b.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr || `pg_dump exit ${code}`));
    });
  });
}

console.log(`Host: ${host} (${ipv4})`);
console.log(`Out:  ${outDir}`);

for (const dump of dumps) {
  process.stdout.write(`  ${dump.name} ... `);
  try {
    await runPgDump(dump.args);
    const st = await fs.stat(path.join(outDir, dump.name));
    console.log(`${(st.size / (1024 * 1024)).toFixed(2)} MB`);
  } catch (err) {
    console.log("FAIL");
    console.error(err.message);
    process.exit(1);
  }
}

const manifest = {
  project_ref: projectRef,
  host,
  created_at: new Date().toISOString(),
  files: dumps.map((d) => d.name),
  note: "full.dump = custom format (pg_restore); schema_only.sql + data_only.sql = plain SQL",
};
await fs.writeFile(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
await fs.writeFile(
  path.join(outDir, "README.md"),
  [
    "# Pełny backup Postgres (pg_dump)",
    "",
    `- Projekt: ${projectRef}`,
    `- Data: ${manifest.created_at}`,
    "",
    "## Pliki",
    "- `full.dump` — format custom (`pg_restore -d ... full.dump`)",
    "- `schema_only.sql` — sam schemat",
    "- `data_only.sql` — same dane (INSERT)",
    "",
    "Zawiera schematy aplikacji i systemowe dostępne dla roli `postgres` (w tym `public`, zwykle też dane powiązane z auth jeśli uprawnienia pozwalają).",
    "",
  ].join("\n")
);

console.log("Done.");
console.log(outDir);
