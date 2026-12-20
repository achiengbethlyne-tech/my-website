# Setup guide: Accountant personal website

The site has two parts:
- **Public site:** `index.html` (anyone can see it)
- **Hidden admin:** `admin.html` (only the admin can log in and edit everything)

Everything is stored in Supabase and the code is hosted from GitHub, the same way as the memorial site. Use HER accounts so she owns it.

> If you already ran an older `setup.sql`, just run the new one again. It adds the Education table and replaces only the old placeholder text, never her own edits.

## 1. Create the Supabase project
1. Sign in at supabase.com and create a new project (for example "accountant-site"). Save the database password.
2. Open **SQL Editor > New query**, paste the whole of `setup.sql`, and click **Run**.
   This creates the tables, the security rules, and two file storage areas (public and private).

## 2. Lock the admin down
1. **Authentication > Sign In / Providers** (or Settings): turn **OFF** "Allow new users to sign up".
   This is important. Without it, strangers could create accounts.
2. **Authentication > Users > Add user > Create new user**: enter her email and a strong password, and tick **Auto Confirm User**.
   This single account is the admin login.

## 3. Allow the password reset link
**Authentication > URL Configuration**
- **Site URL:** your final site address, e.g. `https://herdomain.com`
- **Redirect URLs:** add `https://herdomain.com/admin.html`
  (also add your GitHub/Netlify address while testing, and `http://localhost:5500/admin.html` if you test locally)

## 4. Connect the code to Supabase
1. **Project Settings > API**. Copy the **Project URL** and the **anon public** key.
2. Open `config.js` and paste them in.
3. NEVER paste the `service_role` key anywhere in this code. Only the anon key is safe in a website.

## 5. Put it online (free)
1. Create a GitHub repository (in her account) and upload all these files.
2. Host it with **GitHub Pages**, **Netlify**, or **Cloudflare Pages** (all free). Choose the repository root as the folder.
3. Point her domain at it (Truehost or any registrar) as you did for the memorial site.

## 6. First login
1. Go to `https://herdomain.com/admin.html` (there is no link to it on the public site, bookmark it).
2. Log in and open **Profile**. Her name, email, phone, skills, experience and education are already filled in from her CV (check them).
3. In **Profile**, upload the two files in the `to-upload` folder:
   - `Profile-Photo-Web.jpg` as her **Photo**
   - `Bethline-Achieng-Akongo-CV.pdf` as her **CV**
4. Click **Save profile**. Then add her **Resources** and any **Documents** (certificates and so on).

## About the CV
- **Visitors** click **View CV** and read it on the page. There is no download button.
- **She (logged in)** sees a **Download** button in the viewer, and **Download my CV** in the admin Profile tab.
- To change the CV, upload a new PDF in **Profile > CV** and save. The old file is replaced.
- Honest limit: anything that can be read on a screen can also be photographed or screenshotted. This stops casual downloading, not a determined person. Never put ID numbers or private details in a CV that is shown publicly.
- The CV must be a **PDF or an image** so it can be shown on the page. Word files cannot be previewed.
- The CV lists her referee, as on her original CV. Anyone who views the CV can see his phone number, so make sure he agrees. You can take it out any time by uploading a new CV.

## Using the admin
| Tab | What it does |
|---|---|
| Profile | Name, title, bio, skills, contacts, photo, CV |
| Services | Add, edit, delete services |
| Experience | Jobs, shown as a timeline |
| Education | Schools and qualifications |
| Resources | Tips or articles; untick "Published" to hide |
| Documents | Upload ANY file type (up to 50 MB). Choose Public (shown on the site) or Private (only she can open) |
| Messages | Enquiries and booking requests (with preferred date and time). New ones show a count on the tab, with Reply and Mark as read buttons |
| Account | Change login email or password |

## Forgot password
On the login page click **Forgot password?**, enter the admin email, and open the link that arrives (check spam). It opens a "Set a new password" screen.
If the email never arrives: Supabase **Authentication > Users**, click the user, and set a new password there.

## Notes
- **Changing email** sends a confirmation link; the change applies after it is confirmed.
- Supabase's built-in email sender is limited to a few emails per hour. That is enough for one admin. For more, connect a custom SMTP sender in **Authentication > SMTP**.
- Free Supabase projects pause after about a week with little activity. See "Keep it awake" below.
- To change the colours, edit the first lines of `css/style.css` (`--navy` and `--accent`).

## Keep it awake (free Supabase pauses after about a week of low activity)
If it pauses, the public site cannot load its content until someone presses **Restore** in the Supabase dashboard. Do these two things so it does not happen:

1. **GitHub keep-alive (included).** The file `.github/workflows/keep-supabase-awake.yml` sends a tiny request every 3 days.
   In the GitHub repo go to **Settings > Secrets and variables > Actions > New repository secret** and add `SUPABASE_URL` and `SUPABASE_ANON_KEY` (same values as in `config.js`).
   Then open the **Actions** tab, choose **Keep Supabase awake**, and click **Run workflow** once to check it shows a green tick.
   Note: GitHub switches off scheduled jobs in a repository that has had no activity for 60 days. If that happens, open the Actions tab and enable it again.
2. **Second layer (free): UptimeRobot.** Create a free HTTP monitor on
   `https://YOUR-PROJECT.supabase.co/rest/v1/profile?select=id&limit=1&apikey=YOUR_ANON_KEY`
   with a check every 5 minutes. It also tells you by email if the site stops answering.

Also:
- Supabase emails the project owner about a week before pausing. Do not ignore that email. Opening the project in the dashboard or sending requests keeps it running.
- If it is already paused, open the Supabase dashboard, select the project, and click **Restore**. Data is kept. Do this soon: restore windows are limited, and Supabase's own pages currently disagree on how long (90 days or 1 year).
- Most reliable option: the Pro plan never pauses, but it is paid.

## Booking requests and alerts
- Visitors can choose **Book a consultation** in the contact form, and pick a preferred date and time. It is a request, not an automatic calendar, so she confirms it with the client.
- After sending, the visitor also gets a button to send the same message on her WhatsApp.
- **Get an email whenever someone writes (optional, free):**
  1. Go to web3forms.com and enter HER email. They email an access key (free plan: 250 messages a month).
  2. Open `config.js` and paste the key into `NOTIFY_ACCESS_KEY`.
  3. Send a test message from the site and check her inbox (and spam). I could not test the real service from here.
- Without the key, nothing breaks: messages still appear in **Admin > Messages**.
