"use client";

/**
 * Last-resort error page when the root layout itself fails. It renders its own document
 * without the site's stylesheet, so it uses a few inline styles and the OS colour scheme.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          colorScheme: "light dark",
          textAlign: "center",
        }}
      >
        <title>Something went wrong · Pokébok</title>
        <main style={{ padding: 24 }}>
          <h1 style={{ fontSize: 24, fontWeight: 600 }}>Something went wrong</h1>
          <p style={{ opacity: 0.75 }}>Pokébok could not be loaded. Please try again in a moment.</p>
          <button type="button" onClick={() => retry()} style={{ marginTop: 16, padding: "8px 20px" }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
