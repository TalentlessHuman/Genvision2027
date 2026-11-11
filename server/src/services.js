
import { v2 as cloudinary } from 'cloudinary';

function parseSender(value) {
  const raw = String(value || '').trim();
  const match = raw.match(/^(.*?)\s*<([^<>]+)>$/);

  if (match) {
    return {
      name: match[1].trim().replace(/^['"]|['"]$/g, '') || 'Genvision 2027',
      email: match[2].trim(),
    };
  }

  if (!raw) throw new Error('Email sender is not configured. Set MAIL_FROM.');
  return { name: 'Genvision 2027', email: raw };
}

function parseRecipients(to) {
  const recipients = Array.isArray(to) ? to : [to];

  return recipients.filter(Boolean).map((recipient) => {
    if (typeof recipient === 'string') {
      const match = recipient.trim().match(/^(.*?)\s*<([^<>]+)>$/);
      return match
        ? { name: match[1].trim(), email: match[2].trim() }
        : { email: recipient.trim() };
    }

    if (typeof recipient === 'object' && recipient.email) {
      return {
        email: String(recipient.email).trim(),
        ...(recipient.name ? { name: String(recipient.name).trim() } : {}),
      };
    }

    throw new Error('Invalid email recipient.');
  });
}

export async function sendMail({ to, subject, html, text }) {
  const apiKey = process.env.BREVO_API_KEY;

  if (!apiKey) {
    throw new Error('Email is not configured. Set BREVO_API_KEY in Render.');
  }

  const sender = parseSender(process.env.MAIL_FROM);
  const recipients = parseRecipients(to);

  if (!recipients.length) throw new Error('No email recipient was provided.');

  const payload = {
    sender,
    to: recipients,
    subject: String(subject || ''),
    ...(html ? { htmlContent: html } : {}),
    ...(text ? { textContent: text } : {}),
  };

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const responseText = await response.text();
  let result;

  try {
    result = responseText ? JSON.parse(responseText) : {};
  } catch {
    result = { message: responseText };
  }

  if (!response.ok) {
    throw new Error(
      `Brevo email failed (${response.status}): ${
        result.message || result.code || response.statusText
      }`
    );
  }

  return result;
}

export async function uploadPrivateDocument(file) {
  const accounts = [];

  for (let i = 1; i <= 5; i++) {
    const cloud =
      process.env[`CLOUDINARY_${i}_CLOUD_NAME`] ||
      (i === 1 ? process.env.CLOUDINARY_CLOUD_NAME : '');

    const key =
      process.env[`CLOUDINARY_${i}_API_KEY`] ||
      (i === 1 ? process.env.CLOUDINARY_API_KEY : '');

    const secret =
      process.env[`CLOUDINARY_${i}_API_SECRET`] ||
      (i === 1 ? process.env.CLOUDINARY_API_SECRET : '');

    if (cloud && key && secret) accounts.push({ cloud, key, secret });
  }

  let last;

  for (const account of accounts) {
    try {
      cloudinary.config({
        cloud_name: account.cloud,
        api_key: account.key,
        api_secret: account.secret,
        secure: true,
      });

      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream(
          {
            resource_type: 'raw',
            folder: 'genvision2027/private-documents',
            type: 'authenticated',
            access_mode: 'authenticated',
            use_filename: false,
            unique_filename: true,
          },
          (error, uploaded) => (error ? reject(error) : resolve(uploaded))
        ).end(file.buffer);
      });

      return {
        publicId: result.public_id,
        cloud: account.cloud,
        format: result.format,
      };
    } catch (error) {
      last = error;
    }
  }

  throw new Error(last?.message || 'No Cloudinary account configured.');
}
