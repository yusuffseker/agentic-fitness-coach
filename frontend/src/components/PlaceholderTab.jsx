export default function PlaceholderTab({ title, description }) {
  return (
    <section className="rounded-2xl bg-zinc-900/70 border border-dashed border-zinc-800 p-8 text-center">
      <span className="inline-flex items-center rounded-full bg-zinc-800 border border-zinc-700 px-3 py-1 text-xs font-medium text-zinc-300">
        Yakında
      </span>
      <h1 className="mt-4 text-lg font-bold text-white">{title}</h1>
      <p className="mt-2 text-sm text-zinc-400 max-w-sm mx-auto">
        {description}
      </p>
    </section>
  )
}
