import { BaseSeeder } from '@adonisjs/lucid/seeders'
import User from '#models/user'
import Book from '#models/book'
import db from '@adonisjs/lucid/services/db'
export default class extends BaseSeeder {
  async run() {
    if (process.env.NODE_ENV === 'production')
      throw new Error('Demo seeding forbidden in production')
    const admin = await User.firstOrCreate(
      { email: 'admin@library.test' },
      { fullName: 'Demo Admin', password: 'DemoAdmin123!' }
    )
    await db.from('users').where('id', admin.id).update({ role: 'admin' })
    await User.firstOrCreate(
      { email: 'student@library.test' },
      { fullName: 'Demo Student', password: 'DemoStudent123!' }
    )
    await Book.firstOrCreate({ title: 'The Hobbit' }, { author: 'J. R. R. Tolkien', copies: 3 })
  }
}
