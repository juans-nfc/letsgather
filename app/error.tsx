'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-5 py-16">
      <h1 className="text-[34px] leading-tight font-extrabold">Something broke on our side</h1>
      <p className="mt-2 mb-5">Your answers and photos are safe. Try again in a moment.</p>
      <button type="button" onClick={reset} className="btn w-full">Try again</button>
    </main>
  );
}
