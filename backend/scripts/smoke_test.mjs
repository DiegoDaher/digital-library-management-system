// Smoke test for the Practice II verification scenarios.
// Usage (API running and demo seed loaded): node scripts/smoke_test.mjs
// Optional: API_URL=http://localhost:3333/api node scripts/smoke_test.mjs
const base = process.env.API_URL ?? 'http://localhost:3333/api'
for (let i = 0; i < 40; i++) {
  try { await fetch(base + '/books'); break } catch { await new Promise(r => setTimeout(r, 1000)) }
}
async function call(method, path, token, body) {
  const res = await fetch(base + path, {
    method,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let data; try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { status: res.status, data }
}
const short = (d) => JSON.stringify(d).slice(0, 160)
const log = (name, r, expected) => console.log(`${expected.includes(r.status) ? 'PASS' : 'FAIL'} ${name}: ${r.status} ${short(r.data)}`)

const adminLogin = await call('POST', '/auth/login', null, { email: 'admin@library.test', password: 'DemoAdmin123!' })
log('Login admin', { ...adminLogin, data: adminLogin.data?.token ? 'token received' : adminLogin.data }, [200])
const studentLogin = await call('POST', '/auth/login', null, { email: 'student@library.test', password: 'DemoStudent123!' })
const A = adminLogin.data.token, S = studentLogin.data.token
log('Profile', await call('GET', '/users/me', S), [200])
log('Unauthenticated books', await call('GET', '/books'), [401])
log('Student POST /books (403)', await call('POST', '/books', S, { title: 'X', author: 'Y', copies: 1 }), [403])
log('Student GET /loans (403)', await call('GET', '/loans', S), [403])
log('Invalid register (422)', await call('POST', '/auth/register', null, { fullName: 'A', email: 'bad', password: '1' }), [422])
const search = await call('GET', '/external-books/search?q=' + encodeURIComponent('the hobbit'), S)
log('External search', { status: search.status, data: Array.isArray(search.data) ? `${search.data.length} results, first: ${search.data[0]?.title}` : search.data }, [200, 503])
// Admin creates a 1-copy book for the inventory scenario
const book = await call('POST', '/books', A, { title: 'Inventory Test Book', author: 'QA', copies: 1 })
log('Admin create book', book, [201])
const r1 = await call('POST', '/loans', S, { bookId: book.data.id })
log('Student request loan', r1, [201])
log('Duplicate request (409)', await call('POST', '/loans', S, { bookId: book.data.id }), [409])
// second student for inventory
const email = `student${Date.now()}@library.test`
log('Register second student', await call('POST', '/auth/register', null, { fullName: 'Second Student', email, password: 'SecondStudent123!' }), [201])
const S2 = (await call('POST', '/auth/login', null, { email, password: 'SecondStudent123!' })).data.token
const r2 = await call('POST', '/loans', S2, { bookId: book.data.id })
log('Approve first', await call('PATCH', `/loans/${r1.data.id}/approve`, A), [200])
log('Approve beyond copies (409)', await call('PATCH', `/loans/${r2.data.id}/approve`, A), [409])
log('Return approved loan', await call('POST', `/loans/${r1.data.id}/return`, A), [200])
log('Approve after return (frees capacity)', await call('PATCH', `/loans/${r2.data.id}/approve`, A), [200])
log('History', await call('GET', '/loans/me', S), [200])
log('Dashboard', await call('GET', '/dashboard', A), [200])
log('Logout', await call('POST', '/auth/logout', S2), [204])
log('Token revoked after logout', await call('GET', '/users/me', S2), [401])
