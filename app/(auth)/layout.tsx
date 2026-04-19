export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="app-shell min-h-screen px-4 py-10">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-6xl items-center justify-center">
        {children}
      </div>
    </main>
  );
}
