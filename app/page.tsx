import { getPortalInitialData } from '@/lib/db';
import LibraryPortal from '@/components/LibraryPortal';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let initialData: Awaited<ReturnType<typeof getPortalInitialData>> | null = null;

  try {
    initialData = await getPortalInitialData();
  } catch (error) {
    console.error('HomePage database load error:', error);
  }

  if (!initialData) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center text-slate-900">
        <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-amber-700">
          Database Connection Unavailable
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900">
          Athenaeum Could Not Reach the Catalogue Database
        </h1>
        <p className="mt-2 max-w-md text-sm text-slate-600">
          Verify that your <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">DATABASE_URL</code> environment variable is configured with a reachable PostgreSQL instance and refresh the page.
        </p>
      </main>
    );
  }

  return (
    <LibraryPortal
      initialBooks={initialData.books}
      initialMembers={initialData.members}
      initialLoans={initialData.loans}
      initialStats={initialData.stats}
    />
  );
}
