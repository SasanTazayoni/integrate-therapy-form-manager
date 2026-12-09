import { Resend } from "resend";
import { getEnvVar } from "./requiredEnv";
import { getFrontendBaseUrl } from "./getFrontendBaseUrl";
import { FORM_TITLES, type FormType } from "../data/formTypes";
import { THERAPIST_SIGNATURE } from "./therapistSignature";
import { DATA_NOTICE } from "./dataNotice";
import { EmailDeliveryError } from "./httpErrors";

export type FormLink = { formType: FormType; token: string };

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const formUrl = (baseUrl: string, { formType, token }: FormLink) => `${baseUrl}/${formType}/${token}`;

async function sendClientEmail(to: string, clientName: string | undefined, subject: string, content: string) {
  const resend = new Resend(getEnvVar("RESEND_API_KEY"));
  const { error } = await resend.emails.send({
    from: getEnvVar("FROM_EMAIL"),
    to,
    subject,
    html: `
    <p>Dear ${escapeHtml(clientName ?? "Sir/Madam")},</p>
    ${content}
    ${DATA_NOTICE}
    ${THERAPIST_SIGNATURE}
  `,
  });

  if (error) {
    throw new EmailDeliveryError({ cause: error });
  }
}

export type SendFormLinkParams = FormLink & {
  to: string;
  clientName?: string;
};

export async function sendFormLink({ to, token, formType, clientName }: SendFormLinkParams): Promise<void> {
  const formTitle = FORM_TITLES[formType];
  const link = formUrl(getFrontendBaseUrl(), { formType, token });

  await sendClientEmail(
    to,
    clientName,
    `Your ${formTitle}`,
    `<p>You have been sent a <strong>${formTitle}</strong> to complete.</p>
    <p><a href="${link}">Click here to complete your form</a></p>`
  );
}

export type SendMultipleFormLinksParams = {
  email: string;
  clientName?: string;
  links: FormLink[];
};

export async function sendMultipleFormLinks({ email, clientName, links }: SendMultipleFormLinksParams): Promise<void> {
  if (links.length === 0) return;

  const baseUrl = getFrontendBaseUrl();
  const htmlLinks = links
    .map(
      (link) =>
        `<p><strong>${FORM_TITLES[link.formType]}</strong>: <a href="${formUrl(baseUrl, link)}">Click here to complete</a></p>`
    )
    .join("");

  await sendClientEmail(
    email,
    clientName,
    "Your forms from Integrate Therapy",
    `<p>You have been sent the following forms to complete:</p>
    ${htmlLinks}`
  );
}
