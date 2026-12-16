# Portfolio database and dashboard

The portfolio reads its content (profile, about me, stats, skills, projects, story) from a
Supabase database. You edit that content at **`/admin`** on your site. No code changes needed.

Until `config.js` is filled in, the site shows the content built into `index.html`.

## One-time setup (about 10 minutes)

1. **Create a project.** Go to https://supabase.com, sign in, and click *New project* (the free plan is enough).
2. **Create the tables.** In the project, open *SQL Editor → New query*, paste all of
   [`schema.sql`](schema.sql) and click *Run*. Then do the same with [`seed.sql`](seed.sql),
   which fills the tables with what the site shows today.
3. **Create your login.** Open *Authentication → Users → Add user → Create new user*.
   Enter your email and a strong password, and tick *Auto Confirm User*.
4. **Make that login an admin.** Back in the SQL editor, run (with your own email):
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```
5. **Turn off public sign-ups**, so nobody else can create an account:
   *Authentication → Sign In / Providers → Allow new users to sign up* → off.
6. **Connect the site.** Open *Project Settings → API* and copy the *Project URL* and the
   *anon* (or *publishable*) key into [`../config.js`](../config.js). Commit and push; Vercel or
   Netlify redeploys on its own.

The anon key is meant to be public. The database rules let anyone **read** the content, but only
accounts in `public.admins` can change it or upload files.

## Using the dashboard

Open `https://<your-site>/admin` and sign in.

| Tab | What it changes |
| --- | --- |
| Profile & about | Name, typewriter words, About heading and bio, profile card, email, social links, résumé PDF |
| Stats | The bars under your bio |
| Skills | The skill cards in “The arsenal” and the scrolling ribbon |
| Projects | The episode cards: text, tech tags, live and code links, cover image or colours |
| Story | The “Story arcs” timeline |

- **New website you built?** *Projects → + Add project*, fill it in, tick *Show on site*, *Save*.
- **New résumé?** *Profile & about → Résumé → Upload…*, then *Save profile*.
- Every text has an English and a French field. Leave French empty to show the English text.
- Use ↑ and ↓ on a card to change the order.
- Changes show up on the site the next time a page is loaded.
