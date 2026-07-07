export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <nav className="border-b border-black/10 px-6 dark:border-white/15">
        <div className="flex">
          <span className="border-b-2 border-current px-1 py-3 text-sm font-medium">
            CSV filter
          </span>
        </div>
      </nav>
      <main className="flex-1" />
    </div>
  );
}
