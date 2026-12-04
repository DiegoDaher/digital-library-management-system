import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'
const Library = () => import('#controllers/library_controller')
router
  .group(() => {
    router.post('/auth/register', [Library, 'register'])
    router.post('/auth/login', [Library, 'login'])
    router
      .group(() => {
        router.post('/auth/logout', [Library, 'logout'])
        router.get('/users/me', [Library, 'me'])
        router.get('/users', [Library, 'users'])
        router.get('/books', [Library, 'books'])
        router.get('/books/:id', [Library, 'book'])
        router.post('/books', [Library, 'createBook'])
        router.patch('/books/:id', [Library, 'updateBook'])
        router.get('/external-books/search', [Library, 'search'])
        router.post('/books/import', [Library, 'importBook'])
        router.post('/loans', [Library, 'requestLoan'])
        router.get('/loans/me', [Library, 'history'])
        router.get('/loans', [Library, 'loans'])
        router.patch('/loans/:id/approve', [Library, 'approve'])
        router.patch('/loans/:id/reject', [Library, 'reject'])
        router.post('/loans/:id/return', [Library, 'returnBook'])
        router.get('/dashboard', [Library, 'dashboard'])
      })
      .use(middleware.auth())
  })
  .prefix('/api')
