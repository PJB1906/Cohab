import { useEffect, type ReactNode } from 'react'
import { Logo } from '@/components/Logo'
import { PublicLinks } from './PublicLinks'
import { effectiveDate, email, mail, pages, project, version, type Page } from './publicInfo'

const support = [
  ['General Support', 'We aim to reply in 3–5 working days.'],
  ['Privacy Request', 'Ask for access, a copy, withdrawal or a change to how we use your information. We aim to acknowledge within 7 working days.'],
  ['Data Correction Request', 'Tell us which field needs attention. We may ask you to verify ownership before making changes.'],
  ['Account Deletion Request', 'We aim to complete eligible deletion within 30 days of verification.'],
  ['Grievance', 'Describe the issue and when it happened. Flag urgent safety or privacy risks immediately.'],
  ['Moderation Appeal', 'Include the decision and why you would like a review. We aim to acknowledge within 7 working days.'],
  ['Security Report', 'Report suspected exposure privately, without sending sensitive examples. We aim to acknowledge within 48 hours.'],
] as const
const identity = <>{project} The Cohab Project Team operates the service. Academic supervision does not imply that the university runs, endorses or guarantees it.</>
const request = <a href={mail('Account Deletion Request')}>Email an account deletion request</a>
const warning = 'Cohab support will never ask you to share passwords or one-time codes (OTPs). Keep tokens, ID numbers and private conversations out of email.'
const rights = <>Use <a href="/profile">your profile</a> to edit details, change preferences, manage alerts or withdraw an ID. Block or report from a match or chat. For access, a copy, correction, withdrawal, deletion or a complaint, <a href="/contact">contact the team</a> from your registered address. We check ownership before releasing or changing data. You can ask us to review a refusal and pursue applicable statutory remedies.</>
const conduct = 'No bullying, intimidation, harassment (including sexual harassment), threats, discrimination, hate speech, impersonation, fraudulent profiles, misleading listings, scams, spam, doxxing or sharing personal information without permission.'
const abuse = 'Do not scrape or automatically harvest profiles, misuse codes, bypass access controls, evade restrictions, upload illegal or malicious material, infringe rights or use Cohab to harm people.'
const reports = <>Report or block from the match or chat. We may investigate, warn, remove content, restrict messaging, suspend or ban accounts, preserve relevant evidence and respond to valid legal requests. To challenge a decision, <a href={mail('Moderation Appeal')}>appeal by email</a> with the reason for review.</>
const limits = 'Email verification confirms mailbox access. Optional student ID review checks limited student details. Room review checks submitted listing information. None establishes comprehensive identity, criminal history, honesty, ownership, authority to rent, availability or safety.'
const licence = 'You keep your content. You give Cohab limited permission to store, process, display, deliver to intended recipients and moderate it as needed to operate and improve the features you use. This lasts only as needed for those purposes and justified retention.'
const research = 'Cohab Lab compares fictional profiles. The pair study asks roommates separately about habits, their experience together and outcomes. Both are voluntary and use separate consent. Your membership and matches do not depend on taking part.'
const holds = 'We may keep limited records for unresolved disputes, abuse investigations, fraud prevention, security incidents, legal duties or protecting others. Access should be restricted and the need reviewed until the reason ends.'
const conversation = 'We aim to remove your account identity from conversation history. Where needed for remaining participants or evidence, messages and attachments may remain. Their contents can still identify you. Flag specific content for review. We cannot recall copies others have saved.'
const changes = 'We will give reasonable notice of material changes where possible and show the new version and effective date here.'
const ai = <>If you request a suggestion, Groq may process two-way fit scores for summaries or conversation starters, agreed household choices, selected room facts or a housing search. Skip these tools to avoid that processing. Leave names, contacts, exact addresses, credentials and private details out of searches. Check results for errors. We do not send private chat histories or ID images for these tools or authorise training on your information. <a href="https://console.groq.com/docs/your-data">Groq’s data controls</a> describe possible temporary safety logs.</>
const gmail = <>
  <p>When Gmail delivery is enabled, Cohab uses the Gmail API only to send registration, replacement and password-reset codes. Only the operator of one sending mailbox authorises Google access. Students use an institutional email and Cohab password. You never need to connect a Google account.</p>
  <p>The only scope is <code>https://www.googleapis.com/auth/gmail.send</code>. It allows sending on behalf of that mailbox. It cannot read, search, modify or delete messages, manage labels, access contacts or open Drive.</p>
  <p>Google processes the sender, recipient, subject and message including the code for delivery. The receiving provider also handles the email. Sent and received copies may remain in both mailboxes after expiry.</p>
  <p>OAuth credentials stay in private server configuration. The backend obtains short-lived access tokens as needed. The sender can <a href="https://myaccount.google.com/connections">revoke access in Google Account</a> to stop future authorised use. This does not recall mail already delivered.</p>
  <p>Cohab’s use and transfer of information received from Google APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements. We restrict access and transfers to delivery, security and legal needs. No advertising, commercial profiling, sale, unrelated analytics or AI training.</p>
</>

type Section = readonly [string, string, ...ReactNode[]]
const sections: Record<Page, readonly Section[]> = {
  privacy: [
    ['operator', 'Who runs Cohab', identity, 'This notice covers the website and Android app for students aged 18 and over, initially in India. We limit collection to the features described here.'],
    ['account', 'Registration and security', 'We use your name, institutional email, institution, gender, room needs, password hash and verification state to create and secure your account. For new registrations we record your age declaration, terms acceptance and privacy notice version with the time. We do not need a date of birth.',
      'Email codes last 10 minutes. We store hashes, clear them on successful use and target removal of expired hashes within 24 hours. Depending on configuration, Cohab uses Brevo, Resend, a configured mail server or Gmail to send verification and password-reset codes. The provider receives the sender and recipient addresses and message content, including the code, and may retain delivery records for troubleshooting and abuse prevention.'],
    ['gmail', 'Google Gmail API and Email Verification', gmail],
    ['matching', 'How matching works', 'We use profile and course details, campus, budget, locality, move-in timing, living habits, questionnaire answers and importance weights. We filter for essentials, then estimate fit in both directions. Scores and explanations help eligible members compare preferences. Answers may be inferred from them.',
      'We record suggestions shown, saves, passes, interests, match changes and feedback to operate and evaluate recommendations. Personalised ordering learns from past choices by default. Turn it off in the app to stop fitting and using your personal model. Stored decisions can inform it again if you re-enable it.'],
    ['visibility', 'Profiles and rooms', 'Other members can see relevant profile details, photos, availability and room information. Anyone with a direct media link may see that photo. Avoid addresses, documents and other people’s details. Remove obsolete listings and request removal of old files through support.'],
    ['chat', 'Conversations and contact', 'We store chat text, attachments, read information and contact decisions to deliver conversations. Message text is encrypted on the server. The service can decrypt it. Both people must opt in before Share Contact reveals phone numbers. Withdraw a pending choice before mutual sharing. Anything typed or sent directly goes to the other person.'],
    ['id', 'Optional student ID', 'For a profile badge, submit only a redacted student ID. Never send Aadhaar, PAN, passport or financial documents. Authorised moderators review an encrypted image. A decision clears the active image and may leave the result. Withdraw in profile settings to remove a pending image. Review access lasts at most seven days. Our target is removal by then, but physical cleanup can lag during downtime.'],
    ['moderation', 'Reports and moderation', 'We record reports, reasons, relevant details, safety flags, blocks and moderation decisions. Automated checks may flag messages or trigger temporary restrictions. Moderators can examine flagged evidence relevant to a complaint. We do not use private conversations for unrelated purposes.', reports],
    ['ai', 'Optional AI tools', ai],
    ['study', 'Optional academic research', research, 'Study answers can include demographics, ratings, choices, timing, optional reasons and roommate feedback. Random study IDs, resume codes and pair links make records pseudonymous. Authorised moderators can export individual responses under study IDs for analysis. Keep your code private. Use Studies and withdrawal on the study page to delete your own linked responses. Losing the code can make them impossible to locate. Previously exported records require separate review. Irreversible aggregates cannot be undone.',
      'Only where the study notice, consent and institutional permissions allow, suitably anonymised findings may support university evaluation, a master’s dissertation, papers, conferences, journals and improving Cohab’s matching. Earlier consent limits still apply. No public individual datasets, sale, unrelated commercial use or external AI training.', <a key="withdraw" href="/study">Studies and withdrawal</a>],
    ['providers', 'Hosting and transfers', <>Render hosts the app and processes requests and technical logs. PostgreSQL hosting (such as Neon) holds account and service records. Cloudflare R2 stores profile and listing photos when configured. These services are needed for hosted features. Providers may process data outside India. See <a href="https://render.com/privacy">Render</a>, <a href="https://neon.com/privacy-policy">Neon</a>, <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare</a> and <a href="https://policies.google.com/privacy">Google</a>.</>, 'We do not sell or rent personal data, profiles or scores, use advertising trackers, target ads with personal data or permit unrelated sharing.'],
    ['devices', 'Cookies, storage and notifications', 'A browser cookie keeps you signed in. Remembering a session can keep it after closing the browser. Sign out on shared devices. Device storage can hold accessibility choices, app preferences, drafts and study resume codes. Clearing it can lose drafts or study access.',
      'Optional activity sharing uses activity times. Web push providers process subscription endpoints, keys and notifications when enabled. Use profile and browser controls to turn notifications off. Alerts can appear on a lock screen.'],
    ['retention', 'How long records stay', 'We keep active accounts and needed profile and room photos while in use. We aim to remove obsolete media and close accounts after 24 months of inactivity with advance notice where feasible. We keep chats while needed for conversations. Anonymised research aggregates may remain for academic use.',
      'Indian law determines how long we must retain technical and security logs. Where CERT-In directions apply, the retention period for ICT logs is a rolling 180 days, with secure storage and availability to CERT-In as required. Longer legal periods can apply to logs, registration data and evidence. We target up to 90 days for backups and up to 12 months after resolution for moderation records, subject to provider schedules and legal duties. After a restore, deletions need to be reapplied.', holds],
    ['closure', 'Deleting your account', <>See <a href="/delete-account">account deletion</a> for verification, closure and exceptions. We aim to disable access promptly after verification and erase or de-identify eligible records within 30 days.</>, conversation],
    ['choices', 'Your rights and complaints', rights, warning],
    ['updates', 'Changes to this notice', changes],
  ],
  terms: [
    ['agreement', 'Joining the pilot', identity, <>By registering you agree to these terms and acknowledge the <a href="/privacy">Privacy Policy</a>. Optional AI and research choices are separate. The academic pilot is free, with no subscription or brokerage fee. We will give advance notice and update terms before introducing fees.</>],
    ['eligibility', 'Who can join', 'You must be at least 18 and a student at a supported institution. Use your own valid institutional email and accurate information. Keep your profile current. We may ask you to confirm your affiliation again. Use Cohab for legitimate roommate and accommodation needs.'],
    ['security', 'Protect your account', 'Use a unique password and keep it and every verification code private. Sign out on shared devices. If you suspect misuse, reset your password and report it promptly.', warning],
    ['matches', 'Matching and verification', 'Cohab helps you discover roommates and explore accommodation. Compatibility scores estimate fit from answers and preferences. They cannot predict conduct or guarantee a successful relationship.', limits],
    ['rooms', 'Offering a room', 'List only space you have authority to offer. Describe the room, housemates, rent, fees, deposit, restrictions, condition and availability accurately. Correct errors and remove stale listings.'],
    ['contact', 'Chat and consent', 'Ask before sharing personal information or photographs. Use mutual Share Contact for phone numbers. Respect a pass, a block or a change of mind. Stop contacting people when they withdraw consent, including outside Cohab.'],
    ['rules', 'Conduct and access', conduct, abuse, <>Follow the <a href="/community-guidelines">Community Guidelines</a>. Share only content you have permission to use.</>],
    ['visits', 'Visits, leases and money', <>Meet in public and follow our <a href="/safety">Safety Guidelines</a>. Verify the person, ownership, authority, terms and payment arrangements independently. Inspect accommodation before committing. You are responsible for your safety, rental agreements and external payments.</>, 'Cohab is not a landlord, property manager, broker or escrow service. We do not collect rent, hold deposits or process housing payments. We cannot guarantee a listing or lease.'],
    ['tools', 'Planning, AI and studies', 'Household plans and AI suggestions can contain errors. Review them together. They are not legal advice or guaranteed agreements. You choose whether to use AI tools.', research],
    ['enforcement', 'Reports and appeals', reports],
    ['content', 'Your content and our work', licence, 'The team jointly develops Cohab. Rights in code, original algorithms, designs and branding are subject to ownership agreements, institutional policies, open-source licences and third-party rights.'],
    ['ending', 'Closure and availability', <>Stop using the service whenever you wish. <a href="/delete-account">Request account deletion</a> to close it. We may terminate access for serious or repeated violations. Safety and legal retention may continue.</>, 'We may change, pause or discontinue features during the pilot. We cannot promise continuous availability. We will give notice of significant changes where reasonably possible.'],
    ['law', 'Responsibility and applicable law', 'Indian law applies subject to other mandatory protections. To the extent permitted by law, we are not responsible for independent choices or agreements between members beyond our control. Nothing here limits non-waivable liability, statutory remedies or consumer rights.'],
    ['changes', 'Changes and questions', changes, <>For questions or grievances, <a href="/contact">contact the Cohab Project Team</a>.</>],
  ],
  contact: [
    ['before', 'Before you write', warning, 'These are response targets. Shorter legal deadlines take priority. For complaints covered by Indian intermediary rules, the general deadlines are 24 hours to acknowledge and seven days to resolve. Some urgent content complaints require faster action. For immediate danger, contact local emergency services first.'],
    ...support.map(([topic, text], i): Section => ['help-' + i, topic, text, <a key={topic} href={mail(topic)}>Email about {topic.toLowerCase()}</a>]),
  ],
  'delete-account': [
    ['start', 'Request your own deletion', <>In <a href="/profile">profile settings</a>, choose Request account deletion, enter your current password in the app and confirm. Or write from your registered institutional email. If you lost access, ask support for help with verification.</>, request, warning],
    ['confirm', 'Verification and cancellation', 'We check your signed-in request or confirm control through the registered mailbox before acting. We do not confirm someone else’s membership. Cancel before confirming or contact us immediately to stop a pending request. Completed erasure cannot be reversed.'],
    ['remove', 'What we remove', 'Following verification we aim to disable access promptly and within 30 days delete or de-identify eligible account details, preferences, saves, notifications, profile and listing records and their photos. Your rooms and profile should leave discovery. Study participation uses a separate code. Withdraw through the study too.'],
    ['remain', 'What may remain', conversation, holds, <>Backup copies may persist until rotation. See <a href="/privacy#retention">retention periods and exceptions</a>.</>],
  ],
  about: [
    ['team', 'Our team', identity],
    ['fit', 'Two perspectives on fit', 'Students in India aged 18+ with supported institutional email addresses can compare homes. We check essentials such as overlapping budgets first. We then compare habits using what each person values. A poor fit in one direction lowers the combined score. Read the reasons and ask about compromises.'],
    ['checks', 'What a badge tells you', limits],
    ['research', 'Help us evaluate matching', research, <a key="study" href="/study">Read about the studies</a>],
  ],
  'community-guidelines': [
    ['respect', 'Respect boundaries', 'Disagree respectfully. Accept a pass or block. Stop contact immediately if consent ends. Never pressure someone to share their number, photographs or money.', conduct],
    ['truth', 'Keep listings honest', 'Offer only rooms you may list. Use current photos with permission, disclose all costs and update availability. Never post another person’s details without permission.'],
    ['access', 'Protect the community', abuse],
    ['help', 'Report and appeal', reports],
  ],
  safety: [
    ['privacy', 'Start in chat', 'Keep your home address, documents, schedule and financial details private. Use mutual Share Contact only when ready. A number already shared cannot be recalled.'],
    ['meet', 'Plan your first meeting', 'Meet in daylight in a busy public place. Tell a trusted person your plan and check-in time. Take a friend to viewings, arrange your own transport and leave if uncomfortable.'],
    ['visit', 'Inspect before agreeing', 'Check locks, exits, utilities, damage and who else lives there. Independently verify ownership and authority to rent. Get rent, deposit return, notice, fees and house rules in writing.', limits],
    ['money', 'Avoid payment pressure', 'Pause if asked for a rushed deposit or a fee to view. Verify the payee independently. Never share a banking code, approve unexpected payment requests or install remote access tools. Keep receipts.'],
    ['urgent', 'If something goes wrong', <>Get to safety and contact local emergency services for immediate danger. Contact your bank promptly about suspected fraud. Save relevant evidence privately, block the member and report in the app or <a href="/contact">contact support</a>. Cohab is not an emergency service.</>],
  ],
}

export default function Policy({ page }: { page: Page }) {
  const [, title, intro] = pages.find(([slug]) => slug === page)!
  useEffect(() => {
    document.title = title + ' | Cohab'
    const target = document.getElementById(location.hash.slice(1) || 'top')
    target?.scrollIntoView({ behavior: 'instant' })
  }, [title])
  return (
    <div className="policy" id="top">
      <a className="skip" href="#content">Skip to content</a>
      <header>
        <Logo pilot={false} />
        <nav aria-label="Help"><a href="/">Home</a><a href="/contact">Contact</a></nav>
      </header>
      <main id="content">
        <div className="policy-intro">
          <span>{effectiveDate ? 'Effective ' + effectiveDate : 'Draft for review · Not in force'} · {version}</span>
          <h1 className="poster">{title}</h1>
          <p>{intro}</p>
          <a href={mail('General Support')}>{email}</a>
        </div>
        <div className="policy-body">
          <nav aria-label="On this page">
            <strong>On this page</strong>
            {sections[page].map(([id, heading], i) => <a key={id} href={'#' + id}><span>{String(i + 1).padStart(2, '0')}</span>{heading}</a>)}
          </nav>
          <article>
            {sections[page].map(([id, heading, ...body], i) => (
              <section key={id} id={id} tabIndex={-1}>
                <h2><span>{String(i + 1).padStart(2, '0')}</span>{heading}</h2>
                {body.map((item, j) => <div key={j}>{typeof item === 'string' ? <p>{item}</p> : item}</div>)}
                <a className="up" href="#top">Back to top ↑</a>
              </section>
            ))}
          </article>
        </div>
      </main>
      <footer><PublicLinks /></footer>
    </div>
  )
}
