import type { Metadata } from 'next'

import { AdminDashboard } from '@/components/admin-dashboard'

export const metadata: Metadata = {
  title: 'Administración | Mioki 3D',
}

export default function AdminPage() {
  return <AdminDashboard />
}
