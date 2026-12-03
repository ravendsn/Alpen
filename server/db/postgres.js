const { Pool, types } = require('pg');

// Only SQL supplied by the application reaches this function. User input is
// always passed separately as bound parameters.
function bindPlaceholders(sql) {
  let position = 0;
  return sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|\?/g, (part) => (
    part === '?' ? `$${++position}` : part
  ));
}

function statements(client) {
  return {
    prepare(sql) {
      const query = bindPlaceholders(sql);
      const execute = (parameters) => client.query(query, parameters);
      return {
        async all(...parameters) {
          return (await execute(parameters)).rows;
        },
        async get(...parameters) {
          return (await execute(parameters)).rows[0];
        },
        async run(...parameters) {
          return { changes: (await execute(parameters)).rowCount };
        },
      };
    },
  };
}

function postgresRuntime(pool) {
  return {
    ...statements(pool),
    close: () => pool.end(),
    async transaction(callback) {
      const client = await pool.connect();
      let connectionError;
      try {
        await client.query('BEGIN');
        // Match the SQLite transaction boundary for stock and order state
        // transitions across every running instance of Alpen.
        await client.query('SELECT pg_advisory_xact_lock(1263162161, 1)');
        const result = await callback(statements(client));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          connectionError = rollbackError;
        }
        throw error;
      } finally {
        client.release(connectionError);
      }
    },
  };
}

function openPostgres(connectionString) {
  const url = new URL(connectionString);
  for (const option of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) url.searchParams.delete(option);
  const pool = new Pool({
    connectionString: url.toString(),
    ssl: { rejectUnauthorized: true },
    max: 5,
    connectionTimeoutMillis: 5000,
    onConnect: (client) => client.query('SET search_path TO alpen, pg_catalog'),
    types: {
      getTypeParser: (oid, format) => (
        oid === types.builtins.INT8 && format !== 'binary' ? Number : types.getTypeParser(oid, format)
      ),
    },
  });
  pool.on('error', (error) => console.error('Inactive database connection closed', error.code || error.name));
  return postgresRuntime(pool);
}

module.exports = { openPostgres, postgresRuntime };
