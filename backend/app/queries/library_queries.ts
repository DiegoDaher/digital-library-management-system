import db from '@adonisjs/lucid/services/db'
export default class LibraryQueries {
  books() {
    return db.from('books').orderBy('title').limit(200)
  }
  loans(userId?: number) {
    const q = db
      .from('loans')
      .join('books', 'books.id', 'loans.book_id')
      .select('loans.*', 'books.title')
      .orderBy('loans.id', 'desc')
      .limit(200)
    if (userId !== undefined) q.where('loans.user_id', userId)
    return q
  }
}
