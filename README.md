# Integrate Therapy Form Manager

![HTML](./tech/html.png) ![CSS](./tech/css.png) ![Typescript](./tech/typescript.png) ![Vite](./tech/vite.png) ![React](./tech/react.png) ![Tailwind](./tech/tailwind.png) ![REST-API](./tech/restapi.png) ![Prisma](./tech/prisma.png) ![PostgreSQL](./tech/postgresql.png) ![Neon](./tech/neon.png) ![Node](./tech/node.png) ![Express](./tech/express.png) ![Resend](./tech/resend.png) ![ChatGPT](./tech/chatgpt.png) ![Claude](./tech/claude.png) ![VSCode](./tech/vscode.png) ![render](./tech/render.png) ![ESLint](./tech/eslint.png) ![Vitest](./tech/vitest.png)

> **⚠️ Note:** This is a production application handling sensitive therapy client data. A live demo is not publicly available for privacy and GDPR compliance reasons. Please see the [video demonstrations](#introduction) and [screenshots](#features) below.

## 🎯 Quick Links

- [Video Demonstrations](#introduction) - See the app in action
- [Features](#existing-features) - Detailed feature breakdown
- [Tech Stack](#tools--technologies-used) - Technologies used
- [Architecture](#database-design) - Database design (ERD)
- [Security](#security) - How access and client data are protected
- [Testing](#testing) - Test coverage & results
- [Deployment](#deployment) - How to deploy your own instance

# Introduction

This project was developed for a sole-trader psychotherapist to address a specific business challenge. Previously, the therapist manually sent forms stored in Excel spreadsheets to clients via email. Clients would complete the forms and return them, after which the therapist manually calculated scores based on each client’s responses. Finally, the results were compiled into charts for each questionnaire, which were used to assist in the therapy process during client sessions.

## Problems with the Previous Process

- Some clients submitted partially filled forms.
- Sometimes clients did not fill out the forms at all.
- Some clients altered questions in the form, either accidentally or intentionally.
- Some clients edited the form unnecessarily, changing its format.
- Manually adding results was time-consuming and prone to errors.
- Creating charts from the results was also time-consuming.
- Tracking client results over time was difficult.
- Retrieving old submissions for repeatable forms to compare with new submissions was time-consuming.

The purpose of this project is to simplify the therapist’s workflow and save many hours of unnecessary manual work - such as calculating scores, creating charts, and sending multiple emails back and forth to correct client mistakes. What started as a seemingly simple idea turned out to be far more complex and involved than initially anticipated. I began by drafting a blueprint of how the system should function, but this design evolved continuously as I gained a deeper understanding of how the process could be refined and automated.

This application was developed progressively from April 2025 and refined throughout 2026 as a full-stack web application. It proved to be a challenging project because there were many aspects to consider simultaneously. While I am not yet at a software architect level, I leveraged significant assistance from AI tools throughout development to improve efficiency, code quality, and system design.

This project includes a password-protected admin dashboard that manages the distribution of therapy forms and client records. From the dashboard, an administrator can send either a single form or multiple forms to a client via email, create new client entries (based on an email address), revoke active forms or tokens, delete database records, and deactivate or reactivate client accounts.

Emails are sent through the Resend API, and each contains a unique access token that allows the client to securely open their assigned form. Tokens remain valid for 14 days and stop working once they expire, once the form is submitted, or if the therapist revokes them, preventing clients from retaining indefinite access.

Form submissions are scored automatically by the backend, and only the scores are stored in a PostgreSQL (Neon) database. The individual answers are discarded once they have been scored. These results can be retrieved through the dashboard, where the “Summary” view displays pre-generated charts for clients who have completed specific questionnaires.

This application is hosted on the cloud platform Render. Due to the sensitive nature of the data, a live demo is not publicly available. However, the features section includes multiple screenshots, and I have posted a series of video examples using dummy data, both of which clearly demonstrate how the application works.

[Video 1](https://youtu.be/3WnS_OHUOWU) shows the general functions of the main dashboard. This includes:

- Searching up users who have submitted a form.
- Searching up users who have expired forms.
- Sending a new form to a user.
- Revoking a form from a user.

[Video 2](https://youtu.be/W1-StyVjz9g) shows an interchangeable UI for the form results summary page when a user has submitted multiple SMI forms.

[Video 3](https://youtu.be/Iigw7zTFNBE) shows an example of the form results summary page when a user has submitted all forms.

[Video 4](https://youtu.be/eYBd66YKvYs) shows the process of creating a new user and sending the form bundle to their email. It also shows the email being received (wired up with Resend API) and the forms being opened. After quickly demonstrating all forms, it then shows an example of a form being filled and submitted.

[Video 5](https://youtu.be/Qo2ALHhEPzE) shows a user being deactivated, activated and then permanently deleted.

![Integrate Therapy Form Manager on various devices](documentation/amiresponsive.png)

## 🔧 Key Technical Challenges Solved

### 1. Token-Based Security Without User Accounts

**Challenge:** Clients needed secure form access without creating accounts (reduces friction).  
**Solution:** Each emailed link carries a random token, and only its SHA-256 hash is stored, so a link can't be rebuilt from the database. Links expire after 14 days, stop working once submitted or revoked, and are blocked while a client is deactivated. JSON Web Tokens are used only for the therapist's own login session.

### 2. Complex Multi-Form Scoring Algorithms

**Challenge:** Different questionnaires (YSQ, SMI, BAI, BDI) required different scoring methodologies.  
**Solution:** The backend scores every submission itself, with one scoring function per questionnaire. It rejects any submission with a missing answer or a value outside the questionnaire's scale, and the database rejects scores outside each questionnaire's possible range. The score bands used to label results (for example "Mild" or "Severe") are defined once and shared by the backend and the dashboard.

### 3. Form State Management & Data Integrity

**Challenge:** Preventing duplicate submissions while allowing form resets and revocations.  
**Solution:** Each form moves from pending to submitted, revoked or expired, and the database allows only one open link per questionnaire for each client. Submitting marks the form as submitted and saves its result in a single transaction that only succeeds while the form is still open, so the same link can never be submitted twice. On the page, the Submit button is disabled and says "Loading..." while the answers are being sent, so repeated clicks send only one request.

### 4. Client Data Privacy (GDPR Compliance)

**Challenge:** Handling sensitive therapy data with proper retention and deletion policies.  
**Solution:** Only scores are stored, never individual answers. When the therapist deactivates a client, their record and all their forms, results and audit events are deleted automatically one year later by a scheduled job, and they can also be deleted straight away. Each deletion leaves an entry in the audit log holding only the deleted client's ID, so it can be shown that an erasure request or the retention rule was carried out. Each form email tells the client how their information is used and links to the practice's privacy policy.

### 5. Email Automation & Reliability

**Challenge:** Ensuring timely form delivery and handling email failures gracefully.  
**Solution:** Emails are sent through the Resend API from a single shared template. If an email can't be delivered, the forms created for it are removed so no unusable link is left open, and the therapist is told to check the client's email address. If a form can't be removed either, the message says to revoke it. Successfully sent forms are recorded in the audit log.

# UX

The Integrate Therapy Form Manager was designed to streamline the therapist’s workflow while providing a clear, intuitive experience for clients completing forms. The UX focuses on two main personas: therapists or administrators managing forms, and clients filling them out. For therapists, efficiency is key - the admin dashboard consolidates sending forms, revoking access, reviewing submissions, and visualising results into a single interface. Tasks like creating new clients, sending multiple forms, and generating summary charts now take just a few clicks, saving significant time.

Accessibility and clarity are at the heart of the experience. Forms are easy to read and navigate on any device, with intuitive layouts that guide users naturally from start to finish. Therapists can quickly interpret client data through clear, pre-generated charts and summaries, while clients encounter a calm, approachable interface that makes completing sensitive forms straightforward and stress-free.

Overall, the design balances security, efficiency, and empathy, creating an interface that simplifies therapist workflows, engages clients, and ensures accurate, trustworthy handling of sensitive information.

## Colour palette

![Integrate Therapy Form Manager colour palette](documentation/colourpalette.png)

This colour palette works well for the website because the combination of bright and deep blues conveys trust, calmness, and professionalism, while the light grey and white backgrounds keep the design clean and approachable, and the subtle accent shades provide clarity and visual hierarchy without overwhelming the user.

## Typography

Open Sans is used for body text, while Lora is used for headings. This combination was a deliberate choice to create a calm, professional, and approachable aesthetic. Open Sans provides clean, highly readable text for comfortable reading, and Lora adds elegance and visual distinction to headings, helping guide the user’s attention while reinforcing a sense of trust and credibility throughout the site.

# User stories

To guide the development of Integrate Therapy Form Manager, user stories were created to outline the essential tasks needed to build the website to a high standard. These user stories were further categorised into epics to facilitate an agile development approach.

View a full list of user stories [here](https://github.com/SasanTazayoni/integrate-therapy-form-manager/issues?q=is%3Aissue%20label%3A%22User%20Story%22).

EPIC 1: Authentication

- Authentication for Application Access - As an admin I can log in to the application so that only I can access its features and data. `(MUST HAVE)`

EPIC 2: User Management

- User Search and Form Status Tracking - As an admin I can search for a user in the database so that I can see the user’s status and track their submitted, pending, and expired forms. `(MUST HAVE)`
- Client Deactivation and Automatic Deletion (GDPR Compliant) - As an admin I can deactivate a client so that their forms can no longer be sent or opened, and their data is automatically deleted 1 year after deactivation so that the system remains GDPR compliant and does not retain personal data unnecessarily. `(COULD HAVE)`
- Client Activation - As an admin I can reactivate a previously deactivated client so that they can resume receiving forms and their data becomes accessible again. `(COULD HAVE)`
- Client Deletion - As an admin I can permanently delete a client and all their associated data so that their personal information and forms are fully removed from the system in compliance with GDPR. `(MUST HAVE)`
- Add New Client from Search - As an admin I can add a new client when a searched user does not exist so that I can quickly create client records without leaving the search workflow. `(MUST HAVE)`

EPIC 3: Form Sending & Management

- Send All Unsent Forms via Email - As an admin I can send all unsent forms to a user at once so that the user receives all pending forms efficiently without sending them individually. `(SHOULD HAVE)`
- Send Individual Form via Email - As an admin I can send a single form to a user so that the user receives the specific form they need. `(MUST HAVE)`
- Revoke Individual Form - As an admin I can revoke an individual form so that users cannot have indefinite access to unfilled forms and are required to respond within a set period. `(SHOULD HAVE)`
- Receive Email for Individual Form - As a user I can receive an email with a link to a specific form so that I can complete the required form without waiting for other forms. `(MUST HAVE)`
- Receive Email for Multiple Forms (Bulk Send) - As a user I can receive a single email containing links to multiple forms so that I can complete all pending forms efficiently in one place. `(COULD HAVE)`

EPIC 4: Form Status & Results Tracking

- Display Form Status for Each Client - As an admin I can see the status of each form for a client so that I can quickly understand which forms have been sent, submitted, revoked, expired, or pending without checking individual records. `(SHOULD HAVE)`
- View Form Results Summary - As an admin I can view a summary of all filled-out forms for a client so that I can quickly review the client’s submitted data in one place. `(MUST HAVE)`
- Print Form Results Summary - As an admin I can print the form results summary page and SMI modal so that I can generate a physical copy of the client’s submitted data for review or record keeping. `(COULD HAVE)`
- Capture Client Name and Date of Birth on First Access - As a user I can enter my name and date of birth the first time I access a form so that my identity can be recorded and associated with my form submissions. `(MUST HAVE)`

EPIC 5: Specific Assessment Forms

- YSQ Form with Ratings and Validation - As a user I can complete the YSQ form with guidance, navigation, and validation so that I can accurately submit my responses and have them scored. `(MUST HAVE)`
- SMI Form with Ratings and Validation - As a user I can complete the SMI form with guidance, navigation, and validation so that I can accurately submit my responses and have them scored by subcategory. `(MUST HAVE)`
- Burns Anxiety Inventory (BAI) with Validation - As a user I can complete the BAI form by selecting answers that are scored 0–3 so that I can quickly assess my level of anxiety and submit my responses. `(MUST HAVE)`
- Beck Depression Inventory (BDI) with Validation - As a user I can complete the BDI form by selecting answers that are scored 0–3 so that I can quickly assess my level of depression and submit my responses. `(MUST HAVE)`

EPIC 6: Results Summary Table

- SMI Modes Table with Severity Highlighting - As an admin I can see the severity of each SMI schema mode in a table so that I can quickly identify high, very high, and severe scores. `(MUST HAVE)`
- SMI Score Scale Modal - As an admin I can open a modal to see the SMI score scale so that I can understand the meaning of the SMI scores. `(COULD HAVE)`
- Retrieve Older SMIs - As an admin I can retrieve previously submitted SMI forms so that I can view older results and update the UI for printing or comparison. `(COULD HAVE)`
- YSQ Table with Toggleable Scores - As an admin I can view the YSQ table with score ratings and totals so that I can analyze client data with the option to toggle raw scores or 4-5-6 scores. `(MUST HAVE)`
- BAI and BDI Small Cards with Scores - As an admin I can view the Burns Anxiety Inventory (BAI) and Beck Depression Inventory (BDI) in small cards so that I can quickly see anxiety and depression scores for the client. `(MUST HAVE)`

EPIC 7: UI / UX Enhancements

- Button Hover Ripple Animation Effect - As a user I can see a unique ripple animation when hovering over buttons so that the interface feels interactive and visually engaging. `(COULD HAVE)`
- Autosave In-Progress Forms - As a user I can have my form responses automatically saved while I am filling out a form so that I don’t lose my progress if I leave the page, navigate away, or experience a technical issue. `(WON'T HAVE)`

EPIC 8: Analytics

- Therapist Analytics Dashboard - As an admin I can view an analytics dashboard that shows aggregated data about all my clients’ form activity and results so that I can monitor overall progress, identify trends, and make informed clinical decisions. `(WON'T HAVE)`

# Wireframes

<details>
<summary> Click here to see the Dashboard wireframes </summary>

- ![Dashboard page desktop](documentation/dashboard.jpg)
- ![Dashboard page mobile](documentation/dashboardmobile.jpg)

</details>
<details>
<summary> Click here to see the Form Results Summary wireframes </summary>

- ![Form Results Summary page desktop](documentation/formresults.jpg)
- ![Form Results Summary page mobile](documentation/formresultsmobile.jpg)

</details>
<details>
<summary> Click here to see the Form wireframes (These forms look very similar on desktop and mobile therefore multiple wireframes were not needed for these) </summary>

- ![SMI/YSQ forms followed by BDI/BAI forms](documentation/forms.jpg)

</details>

# Features

## Existing Features

### Dashboard

The Dashboard page consists of:

- An authentication modal to gain access to the application (for security):

![Admin login modal](documentation/adminlogin.png) <br>

- After 5 failed login attempts, logging in is blocked for a short time. Trying again during that time shows how long to wait, counting down until the next attempt is allowed: <br>

![Login lockout countdown](documentation/adminloginlockout.png) <br>

- When the 8-hour session expires, the login modal appears again.
- A lock button in the top-right corner that ends the session straight away and returns to the login modal, for example before leaving the computer. The client's details are cleared, and the login modal is shown over a blurred placeholder picture instead of the real page: <br>

![Lock button](documentation/lockbutton.png) <br>

- A title with a logo either side: <br>

![Title for Dashboard page](documentation/titlewithlogo.png) <br>

- A search bar for searching up clients via their email: <br>

![Search bar](documentation/searchbar.png) <br>
![Search bar empty](documentation/searchbarred.png) <br>
![Search bar with successful search](documentation/searchbargreen.png) <br>
![Search bar loading](documentation/searchbarloadingspinner.png) <br>

- A deactivate button which deactivates the client: their open form links stop working, no new forms can be sent to them, and their data is deleted automatically 1 year after deactivation.
- An activate button which appears when the client is deactivated in order to reactivate them.
- A delete button to permanently delete the client. <br>

![Deactivate and Delete buttons](documentation/deactivatedelete.png) <br>
![Deactivate confirmation modal](documentation/deactivatemodal.png) <br>
![Activate confirmation modal](documentation/activatemodal.png) <br>
![Delete confirmation modal](documentation/deletemodal.png) <br>

- A prompt for adding new users to the database: <br>

![New user](documentation/newuser.png) <br>

- A hover animation on all buttons: <br>

![Hover animation](documentation/hoveranimation.png) <br>

- A control panel for sending and revoking forms as well as to see the status of forms for each particular person. If sending or revoking a form fails, the error appears on that form's own card. After Revoke is pressed in the confirmation modal, the button shows "Loading..." and the modal stays open until the server answers. If an action works but the client's latest status then can't be loaded, an amber note says so instead of a red error. <br>

![Control panel](documentation/controlpanel.png) <br>
![Active form](documentation/activeform.png) <br>
![Expired form](documentation/expiredform.png) <br>
![Resendable SMI form](documentation/resendablesmi.png) <br>
![Sending form](documentation/sendingform.png) <br>

- A summary button to access the Form Results Summary page: <br>

![Summary button](documentation/summarybutton.png) <br>

### Form Results Summary

The Form Results Summary page consists of:

- A header which has a button that links back to the dashboard, the client's name and date of birth if they have been recorded, the title of the page and an icon to print the page from: <br>

![Summary page header](documentation/summarypageheader.png) <br>

- A SMI modes table with the date of submission (if one has been submitted): <br>

![SMI modes table](documentation/smimodestable.png) <br>

- An SMI summary sheet which is accessible via the SMI modes table by clicking on the paper icon: <br>

![SMI summary sheet](documentation/smiscoresummarysheet.png) <br>
![SMI summary sheet lower half](documentation/smiscoresummarysheet2.png) <br>

- An SMI submissions modal for previous submissions which is accessible via the SMI modes table by clicking on the database icon: <br>

![SMI submissions modal](documentation/smisubmissionsmodal.png) <br>

- A YSQ schemas table which can toggle scores: <br>

![YSQ schemas table](documentation/ysqschemastable.png) <br>
![YSQ schemas table inactive](documentation/ysqschemastableinactive.png) <br>

- Small card showing the BDI and BAI scores if they are recorded: <br>

![BDI and BAI cards](documentation/bdibaicards.png) <br>

### Questionnaires

There are 4 distinct questionnaires - YSQ, SMI, BDI, BAI.

The YSQ questionnaire consists of:

- A set of instructions explaining how the form should be filled: <br>

![YSQ instructions](documentation/ysqinstructions.png) <br>

- A dropdown togglable menu with quick instructions for the form: <br>

![YSQ dropdown instructions](documentation/ysqdropdown.png) <br>

- A large questionnaire: <br>

![YSQ questionnaire](documentation/ysqquestionnaire.png) <br>

The SMI questionnaire consists of (similar to YSQ):

- A set of instructions explaining how the form should be filled: <br>

![SMI instructions](documentation/smiinstructions.png) <br>

- A dropdown togglable menu with quick instructions for the form: <br>

![SMI dropdown instructions](documentation/smidropdown.png) <br>

- A large questionnaire: <br>

![SMI questionnaire](documentation/smiquestionnaire.png) <br>

The BDI questionnaire consists of:

- A small questionnaire which is somewhat different to the SMI and YSQ with togglable answers: <br>

![BDI questionnaire](documentation/bdiquestionnaire.png) <br>

The BAI questionnaire consists of (similar to BDI):

![BAI questionnaire](documentation/baiquestionnaire.png) <br>

All questionnaires consist of:

- While the answers are being sent, the Submit and Reset buttons are disabled and a message says "Submitting your answers… this can take up to a minute."
- Pressing Submit with questions left blank takes the client to the first unanswered one and says how many are left, for example "2 questions still need an answer". The count goes down as they are answered.
- Once any question is answered, the browser asks before the page is closed, reloaded or left, so answers aren't lost by accident.
- A reset button which opens a modal to confirm and a submission message when a form is submitted: <br>

![Form reset confirmation modal](documentation/resetmodal.png) <br>
![Form submission message](documentation/submissionmessage.png) <br>

When a user is sent an email with forms, it should look like this. Each email ends with a short section explaining how the client's information is used, with a link to the practice's privacy policy: <br>

![New email with forms](documentation/email.png) <br>
![How your information is used section of the email](documentation/emailprivacy.png) <br>

When a form is submitted, the token becomes inactive therefore the form becomes inaccessible: <br>

![Inactive form](documentation/invalidform.png) <br>

All new users will be asked to provide a name and a date of birth. If the details have already been saved, for example from another form opened in a second tab, the box closes and a short note under the title says so:

![New user information gathering](documentation/newuserdetails.png) <br>

### Accessibility

Across the app:

- Every page has its own browser tab title, for example "Summary sheet | Integrate Therapy".
- Keyboard focus stays inside an open modal, the page behind it can't be reached or read by screen readers, and Escape closes any modal that can be dismissed.
- The Dashboard's email field is labelled, and its success, warning and error messages are announced to screen readers, as are loading indicators and the errors shown on a form's card.
- In the BDI and BAI, each question is a group with its options, so screen readers read them together.
- In the YSQ and SMI, each answer box is named after its question, so a screen reader reads, for example, "Question 12, I worry that…" before the box.
- After a submit attempt, unanswered questions are highlighted, marked as invalid for screen readers and linked to the error message, so a screen reader on one of them also says why. Focus moves to the first unanswered question, and the error message, which is announced, says how many are left and counts down as they are answered.
- While a questionnaire is being submitted, screen readers announce that the answers are being sent.
- In the YSQ and SMI, the up and down arrow keys move between questions.
- In the BDI and BAI, choosing the selected answer again clears it, by clicking, tapping or pressing Space, and a line above the questions says so. A quick double-click keeps the answer selected, so it isn't cleared by accident.
- On the summary sheet, the YSQ table's Raw and 4/5/6 headings are buttons: they can be reached with Tab, screen readers say whether each is on, and choosing the active one again turns it off.
- The rating-scale button on the YSQ and SMI shows a visible outline when reached with the keyboard, tells screen readers whether the scale is open, and Escape closes it and returns focus to the button.
- Text and date inputs show a clear outline when focused.
- The login and "Your information" forms let the browser fill in the username, password, name and date of birth, and their error messages are linked to the inputs so screen readers read them. The name field stops at the 100 characters the server accepts, and the date of birth picker only offers dates from 1900 to today, the range the server accepts. An error in the "Your information" box stays until the name or date of birth is changed.

## Future features

- Autosave in-progress forms is useful because it prevents users from losing their work if they lose internet connection or experience a system error. The browser already asks before a part-filled form is closed or left, but it can't help in those cases. By automatically saving entered information as the user types, it saves time, reduces frustration, and ensures data accuracy. This feature improves user experience and productivity, especially for long or complex forms that would otherwise need to be filled out again from scratch.
- Therapist Analytics Dashboard is useful because it allows therapists to track key metrics about their clients, sessions, and outcomes in one place. It helps visualize trends such as client progress, session frequency, and treatment effectiveness, making it easier to identify patterns and adjust therapeutic approaches. By providing clear data insights, the dashboard supports evidence-based practice, improves client care, and enhances the therapist’s ability to manage workload and measure success over time.

# Tools & technologies used

- [Coolors](https://coolors.co/) used to display colour palette used on the website.
- [Google Fonts](https://fonts.google.com/) used to import 'Lora' and 'Open sans' fonts.
- [Github](https://github.com/) used to manage version control on project development.
- [Render](https://render.com/) used to deploy the frontend as a live static site directly from the repository and to host the backend as a web service.
- [VSCode](https://code.visualstudio.com/) used as the code editor/IDE to develop the project.
- [Amiresponsive](https://amiresponsive.co.uk/) used to display website on the most common devices.
- [ChatGPT](https://chat.openai.com/) used to assist with creating APIs, to assist with test suites and to verify code.
- [Claude](https://claude.ai/) used to assist with code reviews, refactoring, and test suite improvements.
- [Favicon.io](https://favicon.io/) used to generate favicon.
- [React Router](https://reactrouter.com/) used for client-side routing and navigation between pages.
- [Resend API](https://resend.com/) used for sending emails in my application.
- [PostgreSQL database by Neon](http://neon.tech/) used as the Postgres database from Neon Tech.
- PostgreSQL used as the relational database management.
- HTML used to provide the structure and markup for the frontend components.
- CSS used for the main site design and layout.
- TypeScript used for static typing and improved developer tooling to the React codebase for safer, more maintainable code.
- React to build the interactive frontend user interface and manage component-based layouts.
- Vite used as the frontend build tool and development server for fast bundling and hot module replacement.
- [Vitest](https://vitest.dev/) used to write and run the frontend and backend tests, with [Testing Library](https://testing-library.com/) for rendering React components the way a user sees them, and [Supertest](https://github.com/ladjs/supertest) for sending requests through the whole backend.
- Tailwind CSS used as a utility-first CSS framework to style components efficiently.
- [Axios](https://axios-http.com/) used by the frontend to call the backend API.
- [focus-trap-react](https://github.com/focus-trap/focus-trap-react) used to keep keyboard focus inside open modals.
- [Lucide](https://lucide.dev/) used for icons.
- REST API used as the architecture for communication between the frontend and backend services.
- Node.js used as the JavaScript runtime environment to run backend code.
- Express used as the Node.js framework to build API endpoints and manage server-side logic.
- [Prisma](https://www.prisma.io/) used to define the database schema, run migrations, and query the database.
- [JSON Web Tokens](https://github.com/auth0/node-jsonwebtoken) used for the therapist's login session.
- [Helmet](https://helmetjs.github.io/) used to set secure HTTP headers on the backend.
- [node-cron](https://github.com/node-cron/node-cron) used to run the weekly clean-up of inactive clients and of expired lock-button sessions.

# Database design

The database is PostgreSQL, accessed through Prisma. A client can be sent many forms, and each submitted form has exactly one row in the result table for its questionnaire. Only the calculated scores are stored: the server scores the answers on submission and the individual answers are discarded.

![Entity relationship diagram](documentation/erd.png)

Rules the database enforces on top of the diagram:

- **One open link per questionnaire:** a client can have only one pending form of each type (partial unique index).
- **Results match their form:** each result table links to `form` on `(form_id, form_type)`, so a BDI result can only belong to a BECKS form.
- **Status and dates agree:** a form is submitted only if `submitted_at` is set, revoked only if `revoked_at` is set, and a client is inactive only if `inactivated_at` is set. A submission must fall between sending and expiry.
- **Scores stay in range:** BDI 0-63, BAI 0-99, SMI averages 1-6, and each YSQ schema's totals must be achievable for its number of questions.
- **Links can't be recovered from the database:** only the SHA-256 hash of each link token is stored.
- **Deletion:** deleting a client deletes everything about them: their forms, results and audit events. What remains is an audit entry saying that a client was deleted, when, and whether by the therapist or by the one-year rule. It keeps only the client's ID, a random code that nothing else in the app links to a person. The database refuses a deletion entry without that ID, or with any other detail.

# Security

**Therapist login**

- The username and password are checked against the backend's environment variables. Both are always checked, and each comparison takes the same time whatever was typed, so the response time doesn't reveal how much of a guess was right, how long the password is, or whether the username was correct.
- After 5 failed attempts from the same IP address, logins are blocked for 1 minute. Each further lockout doubles the wait, up to 5 minutes, and the login screen counts down until the next attempt.
- A successful login returns a session token (a JSON Web Token) that lasts 8 hours. It's kept in the browser's session storage, so closing the tab ends the session. When it expires the login screen appears again, and the lock button ends the session straight away.
- When the session is locked or expires, the page is removed and the client's details are cleared from the browser. The login screen sits over a blurred placeholder picture rather than the real page, so nothing can be read, even with the browser's developer tools.
- Every dashboard route on the backend rejects requests without a valid session token.
- Locking also ends the session on the server. Each token carries its own random ID, and the lock button sends it to `POST /auth/logout`, which records it in the `revoked_session` table. From then on the backend refuses that token, so a copy taken before locking stops working too. Other logins, for example on another device, keep working. The table holds only these IDs and their expiry times, and the weekly clean-up job deletes rows once the token would have expired anyway.
- If the lock button is pressed while the server can't be reached, the screen still locks, but that one token stays valid until it expires.

**Form links**

- Each link contains a random token. Only its SHA-256 hash is stored, so the database can't be used to rebuild a link.
- A link expires after 14 days, stops working once its form is submitted or revoked, and is blocked while the client is deactivated.
- A link can only save the client's name and date of birth while one of them is missing, which is the only time the form asks for them. Once both are saved, further attempts are refused, so a leaked link can't change a client's details or keep adding rows to the audit log.

**Submissions**

- The server scores the answers itself and rejects incomplete answers, answers outside the questionnaire's scale, and links that belong to a different questionnaire.
- The form is marked as submitted and its result saved in a single database transaction, so the same link can't be submitted twice.

**Data**

- Only scores are stored, never the individual answers.
- Deactivated clients are deleted automatically 1 year after deactivation, and deleting a client removes everything about them. The clean-up runs every time the backend starts and every Sunday at midnight, so a client is deleted at most a week after their one-year date.
- An audit log records client and form actions (such as sending, submitting and revoking forms) without any answers or scores. Deleting a client, by hand or under the one-year rule, leaves an entry holding only the client's ID, which shows the deletion happened.
- Each form email tells the client how their information is used and links to the practice's privacy policy.

**Server**

- Helmet sets secure HTTP headers, and browsers can only call the backend from the frontend's own address.
- The frontend sends security headers too. A Content Security Policy only lets the page load scripts from the site itself, styles and fonts from Google Fonts, and data from the backend, and no other site may show the app inside a frame. This stops clickjacking, and stops an injected script from loading code or sending data anywhere else. The headers are defined in [src/securityHeaders.ts](src/securityHeaders.ts), and `npm run build && npm run preview` serves the built app with them.
- The backend checks every input itself instead of trusting the frontend: emails must be text in a valid format, names must be text of at most 100 characters, and form types must be one of the four questionnaires. Anything else gets a `400` with a clear message before the database is touched.
- Unexpected errors return a generic message to the browser. The details are only written to the server log.
- The app asks search engines not to index it.

# Agile development process

## GitHub Projects

[GitHub Projects](https://github.com/SasanTazayoni/integrate-therapy-form-manager/projects) served as an Agile tool for this project.
It isn't a specialised tool, but with the right tags and project creation/issue assignments, it can be made to work.

Through it, user stories, issues, and milestone tasks were planned, then tracked on a weekly basis using the basic Kanban board.

![screenshot](documentation/projectsboard.png)

## GitHub Issues

GitHub Issues served as another Agile tool. There, I used my own **User Story Template** to manage user stories. It also helped with milestone iterations on a weekly basis.

- [Open Issues](https://github.com/SasanTazayoni/integrate-therapy-form-manager/issues)

![screenshot](documentation/openissues.png)

- [Closed Issues](https://github.com/SasanTazayoni/integrate-therapy-form-manager/issues?q=is%3Aissue%20state%3Aclosed)

![screenshot](documentation/closedissues.png)

### MoSCoW Prioritization

I've decomposed my Epics into stories prior to prioritizing and implementing them.
Using this approach, I was able to apply the MoSCow prioritization and labels to my user stories within the Issues tab.

- **Must Have**: guaranteed to be delivered (_max 60% of stories_)
- **Should Have**: adds significant value, but not vital (_the rest ~20% of stories_)
- **Could Have**: has small impact if left out (_20% of stories_)
- **Won't Have**: not a priority for this iteration

# Testing

## Lighthouse Audit

I've tested my deployed project using the Lighthouse Audit tool to check for any major issues.

| Page                 | Mobile                                                                | Desktop                                                                | Notes       |
| -------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------- |
| Dashboard            | ![screenshot](documentation/lighthouse-dashboard-mobile.png)          | ![screenshot](documentation/lighthouse-dashboard-desktop.png)          | No warnings |
| Form results summary | ![screenshot](documentation/lighthouse-formresultssummary-mobile.png) | ![screenshot](documentation/lighthouse-formresultssummary-desktop.png) | No warnings |
| YSQ                  | ![screenshot](documentation/lighthouse-ysq-mobile.png)                | ![screenshot](documentation/lighthouse-ysq-desktop.png)                | No warnings |
| SMI                  | ![screenshot](documentation/lighthouse-smi-mobile.png)                | ![screenshot](documentation/lighthouse-smi-desktop.png)                | No warnings |
| BDI                  | ![screenshot](documentation/lighthouse-bdi-mobile.png)                | ![screenshot](documentation/lighthouse-bdi-desktop.png)                | No warnings |
| BAI                  | ![screenshot](documentation/lighthouse-bai-mobile.png)                | ![screenshot](documentation/lighthouse-bai-desktop.png)                | No warnings |

## Automated Testing

The frontend and the backend each have their own test suite, written with [Vitest](https://vitest.dev/). The frontend tests render components with Testing Library in a simulated browser (jsdom). The backend tests call the route handlers and helpers directly, with the database and email service replaced by test doubles, so they never touch real data. Some backend tests also send requests through the whole app. One of them checks every therapist-only route: requests with no login, a forged or expired token, or a locked session must get `401`, and a valid login must get through. It reads the route list from the app itself, so a new route added without a login check fails the test unless it is added to the short list of public routes that clients use to fill in their forms.

Other tests check that:

- bad input (such as a number instead of an email, or an unknown form type) gets a `400` from every route that takes an email, a name or a form type, before the database is touched, and unexpected errors return a generic `500` without details;
- the YSQ and SMI result columns, their database range checks and the dashboard tables all match the list of schemas and modes, and the form types match the database;
- the frontend's security headers block framing and outside scripts, and the table in this README lists exactly the same headers.

Both suites cover 100% of statements, branches, functions and lines. Coverage leaves out startup and configuration files, such as the backend's `server.ts`, the database schema and generated code, and also the frontend's page routing in `src/App.tsx`.

### Running the tests

Run these in the repository root for the frontend, and in `backend` for the backend:

- `npm run test` runs the tests with a coverage report and re-runs them when files change.
- `npx vitest run --coverage` runs them once, for example before committing.

### Linting and type checking

- `npm run lint` checks the code with ESLint (in the root and in `backend`).
- `npx tsc -b` type-checks the frontend, and `npx tsc --noEmit` in `backend` type-checks the backend.

### Coverage

Below are the coverage results:

Frontend:

![screenshot](documentation/frontendtestcoverage.png) <br>
![screenshot](documentation/frontendtestcoverage2.png) <br>
![screenshot](documentation/frontendtestcoverage3.png) <br>

Backend:

![screenshot](documentation/backendtestcoverage.png) <br>
![screenshot](documentation/backendtestcoverage2.png) <br>

# Deployment

## Node.js

This project needs **Node.js 26**. Both `package.json` files require `26.x`.

1. Download Node.js 26 from the [Node.js website](https://nodejs.org/en), or install it with a version manager such as [nvm](https://github.com/nvm-sh/nvm).
2. Run the installer and follow the instructions.
3. Check the installed version in a terminal with `node -v`.

## PostgreSQL Database

This project uses a [Neon Database](http://neon.tech/).

To obtain your own Postgres Database, sign-up with your GitHub account, then follow these steps:

- Decide a project name (this is commonly the name of the project: integrate-therapy-form-manager) and a database name and fill in the fields.
- Pick the version of Postgres that you would like from the drop-down menu.
- Pick the region that is closest to you from the drop-down menu.
- Click **Create Project**.
- Open the **Connect** dialog, turn **Connection pooling** off, and copy the connection string. This is your `DATABASE_URL`. Prisma's migrations need this direct connection.

> [!TIP]
> Use a separate database for development, for example a Neon branch, so that local testing and the seed script never touch live client data.

## Resend API

This project uses Resend to send the emails that contain clients' form links.
Once you've created a Resend account and logged in, follow these steps to connect your Node server:

- Go to API Keys (or Settings → API keys) and create a new API key.
- Copy the key immediately — you will not be able to view the full key again after creation.
  - Save this somewhere secure (local `.env`, secrets manager, etc.) and do not commit it to source control.
- (Recommended) Verify a sending domain:
  - In the dashboard, go to Domains → Add Domain (e.g., yourdomain.com).
  - Add the DNS records Resend provides (SPF/TXT, DKIM) with your DNS provider. [Instructions here](https://resend.com/docs/add-a-domain)
  - Wait for propagation and confirm verification in the Resend dashboard — verified domains improve deliverability.

The backend uses two variables for Resend:

- `RESEND_API_KEY` = your Resend API key (e.g. `re_xxxxxxxxxxxxx`)
- `FROM_EMAIL` = the sender shown on the emails (e.g. `"Your Name <noreply@yourdomain.com>"`)

## Backend environment variables

[`backend/.env.example`](backend/.env.example) lists every variable. The backend checks them when it starts, and refuses to start if a required one is missing, if `FRONTEND_BASE_URL` is set but isn't a valid URL, if `CRON_ENABLED` isn't `true` or `false`, if `CRON_SCHEDULE` isn't a valid cron expression, or if `TRUST_PROXY_HOPS` isn't a whole number of 0 or more. In production it also refuses to start if `FRONTEND_BASE_URL` isn't set, or if the secret or password is too short.

| Variable             | Required             | Notes                                                                                                                       |
| -------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`       | Yes                  | Neon connection string                                                                                                      |
| `JWT_SECRET`         | Yes                  | Signs the therapist's login session. At least 32 characters in production                                                   |
| `THERAPIST_USERNAME` | Yes                  | Dashboard login username                                                                                                    |
| `THERAPIST_PASSWORD` | Yes                  | Dashboard login password. At least 16 characters in production                                                              |
| `RESEND_API_KEY`     | Yes                  | See [Resend API](#resend-api)                                                                                               |
| `FROM_EMAIL`         | Yes                  | See [Resend API](#resend-api)                                                                                               |
| `FRONTEND_BASE_URL`  | Yes (in production)  | The frontend's full URL, e.g. `https://your-frontend.onrender.com`. Used for the links in emails and to allow requests from the frontend. In development, a frontend on any `localhost` port is allowed too. Requests from any other site get `403 Origin not allowed` |
| `NODE_ENV`           | No                   | Set by the npm scripts: `npm run dev` uses `development` and `npm run start` uses `production`. Don't set it on Render, because `npm install` then skips the dev dependencies the build needs |
| `PORT`               | No                   | Defaults to `3001`. Render sets it automatically                                                                            |
| `CRON_ENABLED`       | No                   | The clean-up of inactive clients runs at startup and then on the schedule below, unless this is `false`                     |
| `CRON_SCHEDULE`      | No                   | Defaults to `0 0 * * 0` (midnight every Sunday)                                                                             |
| `TRUST_PROXY_HOPS`   | No                   | Defaults to `1`, which is correct for Render. The login lockout uses it to find the client's real IP address. `GET /auth/client-ip`, called with your login token, shows which address the backend sees |

## Render Deployment

This project uses [Render](https://render.com/), a platform as a service (PaaS) that enables developers to build, run, and operate applications entirely in the cloud.

Deployment steps are as follows, after account setup (including workspace setup):

### Backend (web service)

- Select "Projects" which should open a page to select a service.
- Click the "+ New" button in the top right corner.
- Select "New Web Service".
- Connect to your Git provider (Github in my case) and then to the repository (e.g. https://github.com/SasanTazayoni/integrate-therapy-form-manager in my case).
- Give the web service a unique name (different to the frontend's name).
- Set the Region to one that is closest to you.
- Set the "Root Directory" to `backend`.
- Set the "Build Command" to `npm install --include=dev && npx prisma generate && npx prisma migrate deploy && npm run build`. This installs the build tools (TypeScript and the Prisma CLI are dev dependencies), generates the Prisma client (it isn't committed), applies any new database migrations, and compiles the TypeScript.
- Set the "Start Command" to `npm run start`. It runs the backend in production mode.
- Add the variables from [Backend environment variables](#backend-environment-variables), with `FRONTEND_BASE_URL` set to the frontend's URL.
- Click "Deploy Web Service".

> [!IMPORTANT]
> The backend's build applies new database migrations, so after pushing a change that includes a migration, deploy the backend straight away. If Auto-Deploy is off, use "Manual Deploy".

### Frontend (static site)

- Click the "+ New" button in the top right corner again.
- Select "New Static Site".
- Connect to your Git provider (Github in my case) and then to the repository (e.g. https://github.com/SasanTazayoni/integrate-therapy-form-manager in my case).
- Give a unique name for the static site (usually autofilled).
- Leave the "Root Directory" empty, as the frontend is at the root of the repository.
- Set the "Build Command" to `npm install && npm run build`.
- Set the "Publish Directory" to `dist`.
- Set the following Environment Variables:
  - `VITE_API_URL` = the backend's full URL, e.g. `https://your-backend.onrender.com`
  - `VITE_BASE_PATH` = `/` (or leave it unset)
- Click "Deploy Static Site".
- On the left sidebar menu, click the "Redirects/Rewrites" tab.
- Under "Source" add "/\*", under "Destination" add "/index.html", under "Action" add "Rewrite".
- On the left sidebar menu, click the "Headers" tab and add these, each with "Path" set to `/*`. Replace `https://your-backend.onrender.com` with the backend's address, the same as `VITE_API_URL`:

| Name | Value |
| --- | --- |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self'; connect-src 'self' https://your-backend.onrender.com; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` |
| `X-Frame-Options` | `DENY` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `no-referrer` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |

  These are the same headers `npm run preview` sends, from [src/securityHeaders.ts](src/securityHeaders.ts). If that file changes, update them here too. Render sends its own, stricter `Strict-Transport-Security` header, which replaces this one.

> [!NOTE]
> `VITE_` variables are built into the frontend, so redeploy the static site after changing them.

The application should be accessible via the frontend URL when both the frontend and backend are hosted.

## Local deployment

This project can be cloned or forked in order to make a local copy on your own system.

### Cloning

You can clone the repository by following these steps:

1. Go to the [GitHub repository](https://github.com/SasanTazayoni/integrate-therapy-form-manager)
2. Locate the Code button above the list of files and click it
3. Select if you prefer to clone using HTTPS, SSH, or GitHub CLI and click the copy button to copy the URL to your clipboard
4. Open Git Bash or Terminal
5. Change the current working directory to the one where you want the cloned directory
6. In your IDE Terminal, type the following command to clone my repository:
   - `git clone https://github.com/SasanTazayoni/integrate-therapy-form-manager.git`
7. Press Enter to create your local clone.

### Forking

By forking the GitHub Repository, we make a copy of the original repository on our GitHub account to view and/or make changes without affecting the original owner's repository.
You can fork this repository by using the following steps:

1. Log in to GitHub and locate the [GitHub Repository](https://github.com/SasanTazayoni/integrate-therapy-form-manager)
2. At the top of the Repository (not top of page) just above the "Settings" Button on the menu, locate the "Fork" Button.
3. Once clicked, you should now have a copy of the original repository in your own GitHub account!

### Running it locally

The frontend lives at the root of the repository and the backend in the `backend` folder. Each has its own `package.json` and `.env`.

1. Install the dependencies for both:
   - `npm install` in the repository root
   - `npm install` in `backend`
2. Create the two `.env` files by copying the examples and filling in your own values:
   - [`.env.example`](.env.example) → `.env` in the repository root. Leave `VITE_API_URL=/`: the Vite dev server forwards `/auth`, `/clients` and `/forms` requests to the backend on `http://localhost:3001`.
   - [`backend/.env.example`](backend/.env.example) → `backend/.env`. `FRONTEND_BASE_URL` can be left out locally, as it defaults to `http://localhost:5173`. Set it to the live frontend's URL instead if emails sent while running locally should open on the live site, for example on a phone. They then work only if your local backend uses the same database as the live one.
3. Set up the database, in `backend`:
   - `npx prisma generate` creates the Prisma client.
   - `npx prisma migrate deploy` creates the tables by applying the migrations in `backend/prisma/migrations`.
4. (Optional) Add sample data with `npm run seed` in `backend`. It prints links to pending forms that you can open.

> [!CAUTION]
> The seed script **deletes every client, form and audit event** in the database that `DATABASE_URL` points to before adding sample data. It refuses to run when `NODE_ENV=production`, but it cannot tell whether a database holds real client data. Only run it against a development database.

5. Start both servers:
   - In `backend`: `npm run dev` starts the API on `http://localhost:3001` and restarts it when files change.
   - In the repository root: `npm run dev` starts the frontend on `http://localhost:5173`.
6. Stop either server with `CTRL+C`.
