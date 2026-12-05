import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import app from '../src/app.js';
import { pool } from '../src/db.js';

const schemaPath = fileURLToPath(new URL('../db/schema.sql', import.meta.url));
const createdEmails = new Set();

beforeAll(async () => {
  const schema = await readFile(schemaPath, 'utf8');
  await pool.query(schema);
});

afterEach(async () => {
  await pool.query('DELETE FROM users WHERE email = ANY($1)', [[...createdEmails]]);
  createdEmails.clear();
});

afterAll(async () => {
  await pool.end();
});

describe('POST /users', () => {
  test('creates a user and stores only a password hash', async () => {
    const email = `test-${Date.now()}@example.com`;
    const password = 'secure-pass-123';
    createdEmails.add(email);

    const response = await request(app)
      .post('/users')
      .send({ name: 'Test User', email, password });

    expect(response.status).toBe(201);
    expect(response.body).toEqual(
      expect.objectContaining({
        id: expect.any(Number),
        name: 'Test User',
        email,
        created_at: expect.any(String),
      }),
    );
    expect(response.body).not.toHaveProperty('password');
    expect(response.body).not.toHaveProperty('password_hash');

    const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe('Test User');
    expect(rows[0].email).toBe(email);
    expect(rows[0].password_hash).not.toBe(password);
  });

  test('returns 409 when the email is already registered', async () => {
    const email = `duplicate-${Date.now()}@example.com`;
    createdEmails.add(email);
    const user = { name: 'Duplicate User', email, password: 'secure-pass-123' };

    const firstResponse = await request(app).post('/users').send(user);
    const duplicateResponse = await request(app).post('/users').send(user);

    expect(firstResponse.status).toBe(201);
    expect(duplicateResponse.status).toBe(409);
    expect(duplicateResponse.body).toEqual({ error: 'Email already registered' });
  });

  test.each([
    ['missing field', { name: 'Missing Password', email: `missing-${Date.now()}@example.com` }],
    ['invalid email', { name: 'Bad Email', email: 'not-an-email', password: 'secure-pass-123' }],
    ['short password', {
      name: 'Short Password',
      email: `short-${Date.now()}@example.com`,
      password: 'short',
    }],
  ])('rejects %s without inserting a row', async (_caseName, body) => {
    if (body.email.includes('@example.com')) {
      createdEmails.add(body.email);
    }

    const { rows: beforeRows } = await pool.query('SELECT COUNT(*)::int AS count FROM users');
    const response = await request(app).post('/users').send(body);
    const { rows: afterRows } = await pool.query('SELECT COUNT(*)::int AS count FROM users');

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('error');
    expect(afterRows[0].count).toBe(beforeRows[0].count);
  });
});
