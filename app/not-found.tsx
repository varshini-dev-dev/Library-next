import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center text-slate-900">
      <p className="font-mono-tabular text-xs font-semibold text-slate-500">404</p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900">
        Volume Not Found
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-600">
        The requested shelf or portal route does not exist in the Athenaeum catalogue.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
      >
        Return to Library Portal
      </Link>
    </main>
  );
}
