import { Resend } from "resend";
import { getEnvVar } from "./requiredEnv";
import { getFrontendBaseUrl } from "./getFrontendBaseUrl";
import { FORM_TITLES, type FormType } from "../data/formTypes";
import { THERAPIST_SIGNATURE } from "./therapistSignature";
import { EmailDeliveryError } from "./httpErrors";

export type SendMultipleFormLinksParams = {
  email: string;
  clientName?: string;
  links: { formType: FormType; token: string }[];
};

export async function sendMultipleFormLinks({
  email,
  clientName,
  links,
}: SendMultipleFormLinksParams): Promise<void> {
  if (links.length === 0) return;

  const baseUrl = getFrontendBaseUrl();
  const resend = new Resend(getEnvVar("RESEND_API_KEY"));
  const escapeHtml = (text: string) =>
    text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const nameToUse = escapeHtml(clientName ?? "Sir/Madam");
  const htmlLinks = links
    .map(
      ({ formType, token }) =>
        `<p><strong>${FORM_TITLES[formType]}</strong>: <a href="${baseUrl}/${formType}/${token}">Click here to complete</a></p>`
    )
    .join("");

  const htmlBody = `
    <p>Dear ${nameToUse},</p>
    <p>You have been sent the following forms to complete:</p>
    ${htmlLinks}
    ${THERAPIST_SIGNATURE}
  `;

  const { error } = await resend.emails.send({
    from: getEnvVar("FROM_EMAIL"),
    to: email,
    subject: `Your forms from Integrate Therapy`,
    html: htmlBody,
  });

  if (error) {
    throw new EmailDeliveryError({ cause: error });
  }
}
