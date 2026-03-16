import { withAuth } from 'next-auth/middleware'

// Protect authenticated app routes.
// Route-level auth is also enforced in app/(app)/layout.tsx via getSession().
export default withAuth({
  pages: {
    signIn: '/login',
  },
})

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/cases/:path*',
    '/api/cases/:path*',
  ],
}
