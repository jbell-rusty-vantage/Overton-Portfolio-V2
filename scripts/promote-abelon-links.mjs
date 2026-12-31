// Repoints the four published "links" pages to Abelon Labs. Plans by default.
// --apply and --revert need RELEASE_DATABASE_FINGERPRINT; both refuse a page the owner has edited.
import pg from "pg";
import { readFile } from "node:fs/promises";
import { loadLocalEnvironment, validatedTarget } from "./database-target.mjs";
loadLocalEnvironment();
const command = process.argv.find((a) => ["--plan", "--apply", "--revert"].includes(a)) ?? "--plan";
const write = command !== "--plan", revert = command === "--revert";
const target = validatedTarget(process.env, write);
const { edition, entries } = JSON.parse(await readFile(new URL("../content/showcases/abelon-links-promotion.json", import.meta.url), "utf8"));
const canonical = (value) => JSON.stringify(value, (_, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v);
const db = new pg.Client({ connectionString: target.url.href });
await db.connect();
try {
  await db.query(write ? "begin" : "begin isolation level repeatable read read only");
  if (write) await db.query("select pg_advisory_xact_lock(hashtext($1))", [edition]);
  for (const entry of entries) {
    const [from, to] = revert ? [entry.next, entry.expected] : [entry.expected, entry.next];
    const { rows } = await db.query("select p.id,p.blocks from book_pages p join books b on b.id=p.book_id where b.slug=$1 and p.template_code=$2" + (write ? " for update of p" : ""), [entry.slug, entry.template]);
    if (rows.length !== 1) throw Error(`Expected one ${entry.template} page in ${entry.slug}, found ${rows.length}`);
    const [page] = rows;
    if (canonical(page.blocks) === canonical(to)) { console.log(`${entry.slug}: already current`); continue; }
    if (canonical(page.blocks) !== canonical(from)) throw Error(`Owner edit found in ${entry.slug}/${entry.template}; nothing written`);
    if (!write) { console.log(`${entry.slug}: would change ${entry.template}`); continue; }
    const { rows: [saved] } = await db.query("update book_pages set blocks=$1,updated_at=now() where id=$2 returning *", [JSON.stringify(to), page.id]);
    await db.query("insert into revisions(id,entity_type,entity_id,version,author,message,snapshot) values(gen_random_uuid(),'book_page',$1,(select coalesce(max(version),0)+1 from revisions where entity_type='book_page' and entity_id=$1),$2,$3,$4)", [page.id, edition, revert ? "Restore earlier source links" : "Point source links to Abelon Labs", JSON.stringify(saved)]);
    await db.query("insert into audit_log(id,actor,action,entity_type,entity_id,detail) values(gen_random_uuid(),$1,$2,'book_page',$3,$4)", [edition, revert ? "release.links.restore" : "release.links.writing", page.id, JSON.stringify({ book: entry.slug, section: entry.template })]);
    console.log(`${entry.slug}: ${revert ? "restored" : "updated"}`);
  }
  await db.query("commit");
  console.log(`${command} complete on ${target.fingerprint}`);
} catch (error) {
  await db.query("rollback").catch(() => {});
  throw error;
} finally {
  await db.end();
}
