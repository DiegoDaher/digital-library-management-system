import { test } from '@japa/runner'
import OpenLibraryService from '#services/open_library_service'
test('external API transforms a mocked search response', async ({ assert }) => {
  const original = globalThis.fetch
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        docs: [{ key: '/works/OL123W', title: 'Test book', author_name: ['Author'], cover_i: 42 }],
      }),
      { status: 200 }
    )
  try {
    const items = await new OpenLibraryService().search('mock book')
    assert.equal(items[0].title, 'Test book')
    assert.equal(items[0].coverUrl, 'https://covers.openlibrary.org/b/id/42-M.jpg')
  } finally {
    globalThis.fetch = original
  }
})
