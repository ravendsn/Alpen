const env = require('../server/config/env');
const { openInitializedDatabase, sqliteTransaction } = require('../server/db/connection');

// These are the documented demo customers from scripts/seed.js. The repair is
// intentionally name-scoped and only fills blank emails; it never overwrites
// an existing customer email or fabricates addresses for custom records.
const demoCustomerEmails = [
  ['Aling Nena Sari-Sari Store', 'orders.alingnena@example.com'],
  ['Lakeside Minimart', 'orders.lakeside@example.com'],
  ['The Daily Grind Cafe', 'orders.dailygrind@example.com'],
  ['Cornerstone Restaurant', 'orders.cornerstone@example.com'],
  ['Fresh Stop Grocery', 'orders.freshstop@example.com'],
  ['Bayside Hotel', 'orders.bayside@example.com'],
  ['Campus Canteen', 'orders.campus@example.com'],
  ['Highway 5 Convenience', 'orders.highway5@example.com'],
  ['Sunrise Bakery', 'orders.sunrise@example.com'],
  ['Green Valley Resort', 'orders.greenvalley@example.com'],
  ['Public Market Stall 18', 'orders.market18@example.com'],
  ['Northpoint Pharmacy Cafe', 'orders.northpoint@example.com'],
];

function repairDemoCustomerEmails() {
  const db = openInitializedDatabase({ dbPath: env.dbPath, schemaPath: env.schemaPath });
  const dryRun = process.argv.includes('--dry-run');
  const select = db.prepare(`SELECT id, name, email
    FROM customers
    WHERE name = ? AND is_active = 1
    ORDER BY id`);
  const update = db.prepare(`UPDATE customers
    SET email = ?
    WHERE id = ? AND (email IS NULL OR length(trim(email)) = 0)`);
  const repaired = [];
  const skipped = [];

  const run = () => {
    for (const [name, email] of demoCustomerEmails) {
      const matches = select.all(name);
      for (const customer of matches) {
        if (customer.email && String(customer.email).trim()) {
          skipped.push({ id: customer.id, name: customer.name, reason: 'existing email preserved' });
          continue;
        }
        if (!dryRun) update.run(email, customer.id);
        repaired.push({ id: customer.id, name: customer.name, email });
      }
    }
  };

  if (dryRun) run();
  else sqliteTransaction(db, run);
  db.close();

  console.log(JSON.stringify({
    database: env.dbPath,
    mode: dryRun ? 'dry-run' : 'applied',
    repaired,
    skipped,
    note: 'Only blank emails on known demo customer names were eligible; custom records were left unchanged.',
  }, null, 2));
}

repairDemoCustomerEmails();
