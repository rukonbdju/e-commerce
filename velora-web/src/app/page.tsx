export default function HomePage() {
  return (
    <main className="p-6">
      <h1>{process.env.NEXT_PUBLIC_DEFAULT_STORE_NAME ?? 'VELORA'}</h1>
      <p>Coming soon.</p>
    </main>
  );
}
