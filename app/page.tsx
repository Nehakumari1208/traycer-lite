import ProjectOverview from './components/dashboard/ProjectOverview';

export default function Home() {
  return (
    <div className="min-h-screen">
      <div className="container mx-auto px-4 py-8">
        <ProjectOverview />
      </div>
    </div>
  );
}
