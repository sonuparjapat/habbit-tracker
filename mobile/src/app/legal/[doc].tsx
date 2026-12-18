import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Card, Screen, Txt } from '@/components/ui';
import { colors } from '@/theme';
import { developerName, supportEmail } from '@/lib/support';

/**
 * ⚠️ Starting-point text only. Have these reviewed for the countries you launch in
 * (e.g. India DPDP Act 2023, EU GDPR, California CCPA) before publishing.
 * Replace the contact email and company name. Bump TERMS_VERSION on the server when they change.
 */
// Replaced with the support email from Admin → App settings when the page is shown
const CONTACT = '{{contact}}';
const UPDATED = '24 November 2026';

const DOCS: Record<string, { title: string; sections: [string, string][] }> = {
  privacy: {
    title: 'Privacy Policy',
    sections: [
      ['Who we are', 'Holdfast is made and published by {{developer}} ("we"), the developer shown on its Google Play page. We are responsible for your data. Privacy questions and requests: {{contact}}'],
      ['What we collect', 'Your name, email address, timezone and currency, and what you choose to log: trackers, check-ins, trades, expenses, journal notes, weekly reviews and rule breaks. We also record when you accept these policies. If you turn on phone notifications we store a notification token for your phone. For security we log the IP address of sign-in attempts. If you send feedback, or the app crashes, we keep your message or the error report with the app version and platform.'],
      ['What we don’t collect', 'We do not access your contacts, location, camera, microphone, photos or other apps. We do not connect to your broker or bank, and we don’t use an advertising ID.'],
      ['How we use it', 'Only to run Holdfast for you: saving your data, calculating your streaks and reports, sending account emails (verification, password reset, security alerts) and the reminders you switch on — evening check-in by email or phone notification. Product emails only if you opt in; you can opt out anytime.'],
      ['Who can see it', 'Only you. We never sell your data. Administrators can see account details (name, email, sign-up date) and counts, never the content of your trades, expenses, journal or reviews.'],
      ['Service providers', 'We use a few trusted companies only to run the service: Render (servers and database), Vercel (website), Brevo (sending emails) and Google Firebase Cloud Messaging (delivering phone notifications). They process data on our behalf and may not use it for anything else.'],
      ['Advertising', 'Holdfast currently shows no ads. If we add them later we will update this policy and ask for your consent where required.'],
      ['How long we keep it', 'Your data is kept while your account exists. Security logs are deleted after 90 days.'],
      ['Your rights', 'From Profile in the app you can export all your data, change your email and notification preferences, and permanently delete your account. Deletion removes your data from our database immediately; feedback you sent is kept without your name or email.'],
      ['Security', 'Passwords are hashed with bcrypt, data travels over HTTPS, accounts lock after repeated wrong passwords, and sessions can be revoked from every device.'],
      ['Contact', `Questions or requests: ${CONTACT}`],
    ],
  },
  terms: {
    title: 'Terms of Use',
    sections: [
      ['Who we are', 'Holdfast is provided by {{developer}}. By using the app you agree to these terms.'],
      ['The service', 'Holdfast helps you track habits, spending and trading discipline. It is a self-improvement tool.'],
      ['Not financial advice', 'Nothing in the app is financial, investment or trading advice. Trading involves substantial risk of loss. You are solely responsible for your trading and financial decisions.'],
      ['Not medical advice', 'Health and habit features are not medical advice. Talk to a professional about addiction, health or mental-health concerns.'],
      ['Your account', 'Keep your password safe. You must be at least 18 years old. One person per account.'],
      ['Acceptable use', 'Don’t misuse the service, attempt to access other people’s data, or overload our systems. We may suspend accounts that do.'],
      ['Your content', 'You own what you log. You give us permission to store and process it only to provide the service to you.'],
      ['Changes', 'We may update these terms. If we do, we’ll ask you to accept the new version in the app.'],
      ['Contact', CONTACT],
    ],
  },
};

export default function Legal() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const d = DOCS[doc] ?? DOCS.privacy!;
  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: d.title }} />
      <Txt variant="caption" style={{ marginBottom: 16 }}>Last updated {UPDATED}</Txt>
      <View style={{ gap: 12 }}>
        {d.sections.map(([h, body]) => (
          <Card key={h} style={{ gap: 8 }}>
            <Txt variant="h3">{h}</Txt>
            <Txt color={colors.textMuted} style={{ fontSize: 15, lineHeight: 22 }}>{body.replace('{{contact}}', supportEmail() || 'Profile → Help & support in the app').replace('{{developer}}', developerName() || 'the Holdfast team')}</Txt>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
