import { Link } from 'react-router-dom';
import { Button, EmptyState } from '../components/ui/index.jsx';
import { FileQuestion } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="py-16 max-w-lg mx-auto">
      <EmptyState
        icon={<FileQuestion className="w-5 h-5" />}
        title="Page not found"
        description="The page or resource URL does not exist. Return to the Projects workspace to continue."
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link to="/">
              <Button variant="secondary">Home</Button>
            </Link>
            <Link to="/demo">
              <Button variant="secondary">Demo Preview</Button>
            </Link>
            <Link to="/projects">
              <Button>Go to Projects</Button>
            </Link>
          </div>
        }
      />
    </div>
  );
}
