import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import Book from '#models/book'
import db from '@adonisjs/lucid/services/db'
import OpenLibraryService from '#services/open_library_service'
import LoanService, { LibraryError } from '#services/loan_service'
import LibraryQueries from '../queries/library_queries.js'
import {
  registerValidator,
  loginValidator,
  bookValidator,
  importValidator,
  searchValidator,
  loanValidator,
} from '#validators/library'
const external = new OpenLibraryService()
const loans = new LoanService()
const queries = new LibraryQueries()
async function admin(ctx: HttpContext) {
  const user = await db.from('users').where('id', ctx.auth.user!.id).first()
  return user?.role === 'admin'
}
export default class LibraryController {
  async register({ request, response }: HttpContext) {
    const data = await request.validateUsing(registerValidator)
    if (await User.findBy('email', data.email))
      return response.conflict({ message: 'Email already registered' })
    const user = await User.create(data)
    return response.created({ id: user.id })
  }
  async login({ request }: HttpContext) {
    const data = await request.validateUsing(loginValidator)
    const user = await User.verifyCredentials(data.email, data.password)
    const token = await User.accessTokens.create(user)
    return { token: token.value!.release() }
  }
  async logout({ auth, response }: HttpContext) {
    await User.accessTokens.delete(auth.user!, auth.user!.currentAccessToken.identifier)
    return response.noContent()
  }
  async me({ auth }: HttpContext) {
    return db
      .from('users')
      .where('id', auth.user!.id)
      .select('id', 'full_name', 'email', 'role')
      .first()
  }
  async users(ctx: HttpContext) {
    if (!(await admin(ctx))) return ctx.response.forbidden({ message: 'Administrator required' })
    return db.from('users').select('id', 'full_name', 'email', 'role').limit(200)
  }
  async books() {
    return queries.books()
  }
  async book({ params, response }: HttpContext) {
    const book = await db.from('books').where('id', params.id).first()
    return book || response.notFound({ message: 'Book not found' })
  }
  async createBook(ctx: HttpContext) {
    if (!(await admin(ctx))) return ctx.response.forbidden({ message: 'Administrator required' })
    return ctx.response.created(await Book.create(await ctx.request.validateUsing(bookValidator)))
  }
  async updateBook(ctx: HttpContext) {
    if (!(await admin(ctx))) return ctx.response.forbidden({ message: 'Administrator required' })
    const data = await ctx.request.validateUsing(bookValidator)
    return db.transaction(async (trx) => {
      const book = await trx.from('books').where('id', ctx.params.id).forUpdate().first()
      if (!book) return ctx.response.notFound({ message: 'Book not found' })
      const active = await trx
        .from('loans')
        .where({ book_id: book.id, status: 'approved' })
        .select('id')
        .forUpdate()
      if (data.copies < active.length)
        return ctx.response.conflict({ message: 'Copies below active loans' })
      await trx.from('books').where('id', book.id).update(data)
      return { id: book.id, ...data }
    })
  }
  async search({ request, response }: HttpContext) {
    const { q } = await request.validateUsing(searchValidator)
    try {
      return await external.search(q)
    } catch {
      return response.status(503).send({ message: 'Book provider unavailable' })
    }
  }
  async importBook(ctx: HttpContext) {
    if (!(await admin(ctx))) return ctx.response.forbidden({ message: 'Administrator required' })
    const { key, copies } = await ctx.request.validateUsing(importValidator)
    let item
    try {
      item = await external.find(key)
    } catch {
      return ctx.response.status(503).send({ message: 'Book provider unavailable' })
    }
    if (!item) return ctx.response.notFound({ message: 'External book not found' })
    if (await Book.findBy('externalKey', key))
      return ctx.response.conflict({ message: 'Book already imported' })
    try {
      return ctx.response.created(
        await Book.create({
          title: item.title,
          author: item.author,
          externalKey: key,
          coverUrl: item.coverUrl,
          copies,
        })
      )
    } catch (e) {
      if ((e as { code?: string }).code === 'ER_DUP_ENTRY')
        return ctx.response.conflict({ message: 'Book already imported' })
      throw e
    }
  }
  async requestLoan(ctx: HttpContext) {
    if (await admin(ctx)) return ctx.response.forbidden({ message: 'Student required' })
    const { bookId } = await ctx.request.validateUsing(loanValidator)
    try {
      return ctx.response.created(await loans.request(ctx.auth.user!.id, bookId))
    } catch (e) {
      if (e instanceof LibraryError)
        return ctx.response.status(e.status).send({ message: e.message })
      throw e
    }
  }
  async history({ auth }: HttpContext) {
    return queries.loans(auth.user!.id)
  }
  async loans(ctx: HttpContext) {
    if (!(await admin(ctx))) return ctx.response.forbidden({ message: 'Administrator required' })
    return queries.loans()
  }
  private async change(ctx: HttpContext, target: 'approved' | 'rejected' | 'returned') {
    if (!(await admin(ctx))) return ctx.response.forbidden({ message: 'Administrator required' })
    try {
      return await loans.transition(Number(ctx.params.id), target)
    } catch (e) {
      if (e instanceof LibraryError)
        return ctx.response.status(e.status).send({ message: e.message })
      throw e
    }
  }
  async approve(ctx: HttpContext) {
    return this.change(ctx, 'approved')
  }
  async reject(ctx: HttpContext) {
    return this.change(ctx, 'rejected')
  }
  async returnBook(ctx: HttpContext) {
    return this.change(ctx, 'returned')
  }
  async dashboard(ctx: HttpContext) {
    if (!(await admin(ctx))) return ctx.response.forbidden({ message: 'Administrator required' })
    const [books, users, statuses] = await Promise.all([
      db.from('books').count('* as total').first(),
      db.from('users').count('* as total').first(),
      db.from('loans').select('status').count('* as total').groupBy('status'),
    ])
    return { books: Number(books?.total), users: Number(users?.total), loans: statuses }
  }
}
