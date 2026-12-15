import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import './build.mjs';

const { default: worker } = await import('./dist/server/index.js');
const db = new DatabaseSync(':memory:');
for (const migration of readdirSync('drizzle').filter(name => name.endsWith('.sql')).sort()) {
  db.exec(readFileSync('drizzle/' + migration, 'utf8'));
}
const env = { GROQ_API_KEY:process.env.GROQ_API_KEY, DB: { batch(statements) {
  db.exec('BEGIN');
  try {
    const results=statements.map(statement=>statement.run());
    db.exec('COMMIT');
    return results;
  } catch(error) { db.exec('ROLLBACK'); throw error }
}, prepare(sql) {
  const statement = db.prepare(sql);
  return { bind(...values) {
    return {
      first: () => statement.get(...values),
      all: () => ({ results: statement.all(...values) }),
      run: () => ({ meta: statement.run(...values) })
    };
  } };
} }, QUIZ_HOST_PASSWORD: process.env.QUIZ_HOST_PASSWORD };
const portFlag = process.argv.indexOf('--port');
const port = Number(portFlag > 0 ? process.argv[portFlag + 1] : process.env.PORT || 4173);
createServer(async (req, res) => {
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const request = new Request(new URL(req.url, 'http://' + req.headers.host), {
      method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined
    });
    const result = await worker.fetch(request, env);
    res.writeHead(result.status, Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch (error) {
    console.error(error);
    res.writeHead(500).end('Preview request failed');
  }
}).listen(port, '0.0.0.0');
