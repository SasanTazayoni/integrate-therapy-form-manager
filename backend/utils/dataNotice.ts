import { TOKEN_TTL_DAYS } from "./tokens";

export const PRIVACY_CONTACT_EMAIL = "info@integratetherapy.co.uk";
export const PRIVACY_POLICY_URL = "https://integrate-therapy.vercel.app/privacy-policy";

export const DATA_NOTICE = `
    <p><strong>How your information is used</strong></p>
    <p>
      Your name, date of birth and questionnaire scores are stored securely and can only be seen by your therapist.
      Your individual answers are not kept, only the overall scores.
      The links in this email are personal to you and expire after ${TOKEN_TTL_DAYS} days.
    </p>
    <p>
      The questionnaires are hosted by Render, your information is stored by Neon, and this email was sent through Resend.
      These are US-based services, so your information may be transferred outside the UK, with the safeguards that UK data protection law requires.
    </p>
    <p>
      Your information is deleted automatically one year after your therapist marks you as no longer an active client, or sooner if you ask.
      To see, correct or delete your information, contact
      <a href="mailto:${PRIVACY_CONTACT_EMAIL}">${PRIVACY_CONTACT_EMAIL}</a>.
      Full details are in our <a href="${PRIVACY_POLICY_URL}">privacy policy</a>.
    </p>
  `;
