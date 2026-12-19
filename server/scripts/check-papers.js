const readline = require("readline");
const { Pool } = require("pg");
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.question("Paste the qbp-control connection string and press Enter: ", async (answer) => {
  rl.close();
  const url = answer.trim().replace(/^["']|["']$/g, "").replace(/\.+$/, "");
  const pool = new Pool({ connectionString: url, ssl: { rejectUnauthorized: false } });
  try {
    console.clear();
    const t = await pool.query("select table_name from information_schema.tables where table_schema='public' order by 1");
    const rows = [];
    for (const { table_name } of t.rows) {
      const n = await pool.query(`select count(*)::int as n from public."${table_name}"`).catch(() => ({ rows: [{ n: "?" }] }));
      rows.push({ table: table_name, rows: n.rows[0].n });
    }
    console.log("\nTables:"); console.table(rows);
    const cols = await pool.query("select table_name, string_agg(column_name || ' (' || data_type || ')', ', ' order by ordinal_position) as columns from information_schema.columns where table_schema='public' and table_name <> 'questions' group by 1 order by 1");
    console.log("\nColumns of the other tables:");
    for (const r of cols.rows) console.log(`\n${r.table_name}:\n  ${r.columns}`);
  } catch (e) { console.log("Error:", e.message); }
  await pool.end();
});
