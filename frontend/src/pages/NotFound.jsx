import { Link } from 'react-router';
import { Compass } from 'lucide-react';
import { ROUTES } from '../lib/routes';
import WorkspaceLayout from '../components/layout/WorkspaceLayout';
import EmptyState from '../components/ui/EmptyState';
import Button from '../components/ui/Button';

export default function NotFound({ user, onSignOut }) {
  return (
    <WorkspaceLayout
      user={user}
      onSignOut={onSignOut}
      breadcrumbs={[
        { label: 'Dashboards', to: ROUTES.dashboards },
        { label: 'Not found' },
      ]}
    >
      <main className="mx-auto w-full max-w-4xl px-5 py-16 sm:px-8">
        <EmptyState
          icon={Compass}
          title="Page not found"
          description="The URL you opened does not exist or the dashboard may have been removed."
          action={
            <Link to={ROUTES.dashboards}>
              <Button variant="primary" size="md">
                Go to dashboards
              </Button>
            </Link>
          }
        />
      </main>
    </WorkspaceLayout>
  );
}
