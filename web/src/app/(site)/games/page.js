import Link from 'next/link';
import { GAMES, STUDIO } from '@/lib/games';

export const metadata = { title: `${STUDIO} games`, alternates: { canonical: '/games' } };

/** The studio's games, each with a link to its privacy policy. */
export default function GamesPage() {
  return (
    <div className="site">
      <main className="site-main" style={{ maxWidth: 760 }}>
        <h1 style={{ fontSize: 36, marginTop: 32 }}>{STUDIO}</h1>
        <p className="muted" style={{ margin: '8px 0 28px' }}>Free games and apps that work offline.</p>
        <div className="stack">
          {GAMES.map((g) => (
            <section key={g.slug} className="card">
              <h2 style={{ marginBottom: 6 }}>{g.name}</h2>
              <p className="muted" style={{ margin: '0 0 10px' }}>{g.tagline}</p>
              <Link href={`/games/${g.slug}/privacy`}>Privacy policy</Link>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
