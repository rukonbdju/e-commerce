import { redirect } from 'next/navigation';

/** T-18 puts the KPI overview here. */
export default function AdminHomePage() {
  redirect('/admin/products');
}
