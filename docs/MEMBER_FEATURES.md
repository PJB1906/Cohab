# Cohab member tools

## Start a local build

Use the existing backend environment and its configured PostgreSQL database.
Keep SECRET_KEY stable. Changing it without re-encrypting existing data
makes previously encrypted fields unreadable. Back up a populated database
before migrating. Keep the database private. From the project root in PowerShell, run

    Set-Location backend
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
    .\.venv\Scripts\python.exe -m alembic upgrade head
    Set-Location ../frontend
    npm.cmd ci
    npm.cmd run build

Revision d92af30c8b71 follows c4e2a8b1d9f3. It gives existing rooms a
30-day availability window from migration. A downgrade drops new data,
including private notes and media. Restart the API with the normal project
settings and serve the production build from the same origin.

The next revision, b56133f21a92, adds campus preferences. Run both
migrations before using the updated backend. The normal local deployment
can serve the built frontend and API together. Continue from frontend.

    Set-Location ../backend
    .\.venv\Scripts\python.exe -m uvicorn cohab.main:app --host 127.0.0.1 --port 8000

Open http://127.0.0.1:8000/ in a browser.

## Where to find the tools

| Screen | Actions |
| --- | --- |
| Matches | Compare two or three people, open a score, browse areas, use Ask Cohab or expand room costs |
| Saved | Open Details & note to add a private reminder |
| Chats | Open Plan together to discuss habits, choose viewings and agree on house rules |
| Campus | Join student polls or opt in to groups of three or four |
| Household | Open the panel in a cohabiting pair’s chat to claim chores or record bills |
| Profile | Manage accessibility, activity, ID review and room availability |

Group choices and poll answers are stored on the member record. Leaving
a community removes the member's vote. Leaving group matching clears the
choice. The household board is shared by two people and remains separate
from group suggestions. It stores structured data with the plan.
See D-14.31 in DECISIONS.md for scoring, privacy and pilot limits.

## Optional integrations

Configure the API process using backend/.env.example. Keep credentials out
of browser builds, screenshots and source control.

- GROQ_API_KEY enables the five assistant actions. GROQ_MODEL defaults to
  openai/gpt-oss-20b. Check the [Groq model list](https://console.groq.com/docs/models)
  and [API compatibility](https://console.groq.com/docs/openai) when switching models.
  Search needs JSON mode. The built-in limit is 20 requests per member per
  hour per process. The interface asks before sending data. Summaries and
  conversation suggestions use per-habit fit scores. Agreements use only
  mutually selected terms. Room drafts use rent, deposit, room type and
  approved amenity names. Search sends the text the member enters. The
  contact detector cannot catch every identifier. Never enter personal details.
  The server validates parsed filters and applies them to the current match
  list. Near campus defaults to 3 km and excludes unknown distances.
- Push needs a matching VAPID_PUBLIC_KEY (URL-safe base64), VAPID_PRIVATE_KEY
  (pywebpush-compatible key or PEM path), and VAPID_SUBJECT (mailto URI).
  Use HTTPS or localhost and the production build. In Profile, subscribe
  on one browser per account. Signing out clears the server subscription.
  The API sends generic alerts for mutual matches and new eligible members.
  Delivery is best effort with a per-process limit of four per hour per member.
  The service worker does not cache account data. Full browsing requires a
  connection. The in-app notification centre works without push keys.

## Pilot boundaries

- The map is a schematic of selected Bengaluru neighbourhoods. Other areas
  appear in a list. Distances are host estimates. Shared search applies
  both members’ eligibility rules. Confirm capacity for two with the host.
- A viewing is an in-app plan, without external bookings or calendar sync.
  An agreement is an editable discussion draft. AI never sends a chat or
  edits a listing automatically.
- Recent activity shows only a 24-hour indicator after opt-in. Larger text
  and reduced motion are device preferences.
- The server encrypts notes, chat media, push subscriptions and pending ID
  images using the existing chat encryption scheme. Plans and reaction
  metadata are stored in structured fields. A note is removed on unsave.
  Attachments and ID images have a 5 MiB upload limit. Chat media can
  contain contact information that text screening cannot detect.
- Staff use /moderation to review redacted student IDs and room photos.
  A decision or withdrawal clears the ID image from the live record.
  Refresh the queue after a replacement document or an edited listing.
  Pending requests need staff follow-up. Define retention and backup
  handling before accepting real documents. Room review flags reused photo
  URLs or identical descriptions of at least 20 characters with the same
  locality and rent. Review cannot prove ownership or detect every duplicate.
  A room drops out of new recommendations after 30 days without confirmation.
  Existing conversations stay open.

## Release checks

Use synthetic accounts and a separate database. Test both sides of a
conversation, blocked access, a fresh and expired listing and review by
a different moderator. Check a blocked pair cannot access a group or household. Test the five opt-in assistant actions with synthetic
data on a configured server. Verify a physical phone can install the app,
record and play a voice note and navigate the chat and planning sheets.
Push delivery is deferred for this release. Confirm browser-specific permission denials
leave text chat and the in-app inbox usable.
