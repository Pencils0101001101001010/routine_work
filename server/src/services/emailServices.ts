import { Resend } from "resend";
import type { JobMatch } from "../types/index.js";

const resend = new Resend(process.env.RESEND_API_KEY);

export type TrackedMatch = JobMatch & { trackingId: string };

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export async function sendMatchNotification(
  email: string,
  matches: TrackedMatch[],
  jobTitle: string,
  location: string,
): Promise<{
  success: boolean;
  reason?: string;
  error?: unknown;
  providerId?: string;
}> {
  const jobs = matches.map((m) => ({
    title: m.title || "an available vacancy",
    company: m.company || "A company",
    url: `${process.env.TRACKING_API_URL}/r/${m.trackingId}`,
  }));

  const jobBlocks = jobs
    .map(
      (job) => `
        <div style="margin: 0 0 28px;">
          <h2 style="font-size: 18px; line-height: 1.4; margin: 0 0 12px; color: #111111;">
            ${escapeHtml(job.company)} is hiring: ${escapeHtml(job.title)}
          </h2>
          <a href="${job.url}" style="display: inline-block; background-color: #2563eb; border-radius: 6px; color: #ffffff; text-decoration: none; font-size: 15px; font-weight: bold; padding: 12px 28px;">
            View and apply
          </a>
        </div>`,
    )
    .join("");

  const textList = jobs
    .map((job) => `${job.title} at ${job.company}: ${job.url}`)
    .join("\n");

  const label = jobs.length === 1 ? "match" : "matches";
  const heading = `${jobs.length} new job ${label} for ${jobTitle.trim()} in ${location.trim()}`;

  try {
    const { data, error } = await resend.emails.send({
      from: "RoutineWorks <notifications@update.gisteraand.co.za>",
      to: email,
      subject: heading,
      text: `${heading}\n\n${textList}`,
      html: `
        <div style="font-family: Arial, Helvetica, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; color: #1a1a1a; background-color: #ffffff;">
          <p style="font-size: 13px; color: #2563eb; font-weight: bold; text-transform: uppercase; margin: 0 0 12px;">
            ${escapeHtml(heading)}
          </p>
          <p style="font-size: 15px; line-height: 1.6; margin: 0 0 28px; color: #3a3a3a;">
            These listings match a preference you saved. Applications go through the original job posting.
          </p>
          ${jobBlocks}
          <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 0 0 20px" />
          <p style="font-size: 12px; color: #8a8a8a; line-height: 1.5; margin: 0">
            Jobs by
            <a href="http://www.adzuna.co.za">
              <img src="https://zunastatic-abf.kxcdn.com/assets/images/press/adzuna_logo/adzuna_logo.jpg" alt="Adzuna logo" width="50" height="20" />
            </a>
            &nbsp;&middot;&nbsp; You're receiving this because you saved a job preference on RoutineWorks.
            To unsubscribe, log in to your profile to delete preferences.
          </p>
        </div>`,
    });

    if (error) {
      console.error(`Failed to send email to ${email}:`, error);
      return { success: false, reason: "exception", error };
    }

    return { success: true, providerId: data?.id };
  } catch (err) {
    console.error(`Unexpected error sending to ${email}:`, err);
    return { success: false, reason: "exception", error: err };
  }
}
