import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/PageHeader'

export function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" lead="That address does not exist in Bauk." />
      <Link to="/app" className="btn btn-outline">Back to Home</Link>
    </>
  )
}
