import Link from 'next/link';
import { notFound } from 'next/navigation';
import { findGame, GAMES, STUDIO } from '@/lib/games';
import { getSiteConfig } from '@/lib/siteConfig';

// One page per game in lib/games.js, built ahead of time (any other address shows "not found")
export function generateStaticParams() {
  return GAMES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }) {
  const game = findGame((await params).slug);
  return game ? { title: `${game.name} privacy policy`, alternates: { canonical: `/games/${game.slug}/privacy` } } : {};
}

const APP_TEXT = {
  'Your game progress': 'Your finished workouts, plans, habits, strength tests, body weight and waist (if you write them down), weights, food choices, water and settings are saved only on your own device. They are never sent to us, and they are deleted when you uninstall the app or press "Delete my data" in Settings. Your answers to the safety questions are not saved at all. The trainer’s voice is your phone’s own reading voice, and the daily reminder is made by your phone.',
  Children: 'The app is made for adults (18 and older). Because it collects no data at all, it collects no data from children either.',
};

/** Privacy policy for one offline game. Written in plain words, matching what the game really does. */
export default async function GamePrivacyPage({ params }) {
  const game = findGame((await params).slug);
  if (!game) notFound();
  const { supportEmail } = await getSiteConfig();

  // The text follows each game's switches in lib/games.js, so turning ads on later is a one-line change there.
  const sections = [
    ['Who we are', `${game.name} is made and published by ${STUDIO} ("we"), the developer shown on its Google Play page.`],
    game.ads
      ? ['What we collect', 'We do not collect your name, email, contacts, photos or location, and the game has no sign-up. Our advertising partner (below) uses your device’s advertising ID and basic device information to show ads and measure them.']
      : ['What we collect', 'Nothing. The game has no sign-up, and we do not collect, store or share any personal information: no name, email, location, contacts, photos, device identifiers or usage analytics.'],
    ['Your game progress', 'Your levels, stars and settings (and any player names you type in a game that has them) are saved only on your own device. They are never sent to us, and they are deleted when you uninstall the game.'],
    game.ads
      ? ['Advertising', 'The game shows ads served by Google AdMob. Google may use your device’s advertising ID and approximate location (from your IP address) to show and measure ads. Where the law requires it, the game asks for your consent before personalised ads are shown, and you can change that choice from the game’s settings. You can also reset or delete your advertising ID in your phone’s settings. Google’s policy: https://policies.google.com/technologies/ads']
      : ['Advertising', 'This version of the game shows no ads and contains no third-party services that collect data. If a future version adds ads, this policy will be updated before that version is released, explaining what is used and the choices you have.'],
    ['Internet', game.ads ? 'The game can be played completely offline. When you are online, ads are loaded from our advertising partner.' : 'The game can be played completely offline and does not send data over the internet.'],
    ['Children', game.ads ? 'The game is made for a general audience, not for children under 13. Ads are configured to be suitable for a general audience.' : 'The game is made for a general audience. Because it collects no data at all, it collects no data from children either.'],
    ['Changes', 'If we change this policy, the new version will appear on this page with a new date.'],
    ['Contact', supportEmail ? `Questions about this policy: ${supportEmail}` : `Questions about this policy: contact ${STUDIO} through the game's Google Play page.`],
  ];

  // An app that is not a game says "app" instead of "game", and tells what a fitness app keeps on the phone.
  const text = game.app ? sections.map(([h, b]) => [h.replace('Your game progress', 'Your workouts and choices'), APP_TEXT[h] ?? b.replace(/\bThe game\b/g, 'The app').replace(/\bthe game\b/g, 'the app')]) : sections;

  return (
    <div className="site">
      <main className="site-main" style={{ maxWidth: 760 }}>
        <p className="muted" style={{ marginTop: 32 }}>
          <Link href="/games">{STUDIO}</Link>
        </p>
        <h1 style={{ fontSize: 36, marginTop: 8 }}>{game.name} privacy policy</h1>
        <p className="muted" style={{ margin: '8px 0 28px' }}>Last updated {game.updated}</p>
        <div className="stack">
          {text.map(([heading, body]) => (
            <section key={heading} className="card">
              <h2 style={{ marginBottom: 8 }}>{heading}</h2>
              <p className="muted" style={{ margin: 0, lineHeight: 1.65 }}>{body}</p>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
