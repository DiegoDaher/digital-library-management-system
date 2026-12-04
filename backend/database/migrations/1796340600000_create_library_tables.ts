import { BaseSchema } from '@adonisjs/lucid/schema'
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('users', (t) => {
      t.string('role', 20).notNullable().defaultTo('student')
    })
    this.schema.createTable('books', (t) => {
      t.increments('id')
      t.string('title').notNullable()
      t.string('author').notNullable()
      t.string('external_key').unique()
      t.string('cover_url', 500)
      t.integer('copies').unsigned().notNullable()
      t.timestamp('created_at')
      t.timestamp('updated_at')
    })
    this.schema.createTable('loans', (t) => {
      t.increments('id')
      t.integer('user_id').unsigned().references('users.id').notNullable()
      t.integer('book_id').unsigned().references('books.id').notNullable()
      t.enum('status', ['pending', 'approved', 'rejected', 'returned'])
        .defaultTo('pending')
        .notNullable()
      t.timestamp('due_at').nullable()
      t.timestamp('returned_at').nullable()
      t.timestamp('created_at').defaultTo(this.now())
      t.index(['book_id', 'status'])
      t.index(['user_id', 'status'])
    })
  }
  async down() {
    this.schema.dropTable('loans')
    this.schema.dropTable('books')
    this.schema.alterTable('users', (t) => t.dropColumn('role'))
  }
}
