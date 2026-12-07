import { randomUUID } from 'node:crypto';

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

function mediaAccounts() {
  return Array.from({ length: 5 }, (_, index) => {
    const get = key => process.env[`CLOUDINARY_${index + 1}_${key}`] || (index === 0 ? process.env[`CLOUDINARY_${key}`] : '');
    return { cloud_name: get('CLOUD_NAME'), api_key: get('API_KEY'), api_secret: get('API_SECRET') };
  }).filter(account => account.cloud_name && account.api_key && account.api_secret);
}

export async function uploadMedia(file, options) {
  for (const account of mediaAccounts()) {
    try {
      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream({ ...account, ...options },
          (error, uploaded) => error ? reject(error) : resolve(uploaded)
        ).end(file.buffer);
      });
      return { url: result.secure_url, publicId: result.public_id, format: result.format, cloud: account.cloud_name };
    } catch (error) {
      console.error('Cloudinary upload failed:', error.http_code || error.code || 'provider error');
    }
  }
  throw new Error('Cloudinary upload unavailable. Try again later.');
}

const documentExtensions = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export function uploadPrivateDocument(file) {
  return uploadMedia(file, {
    resource_type: 'raw', type: 'authenticated', folder: 'genvision2027/private-documents',
    public_id: `${randomUUID()}.${documentExtensions[file.mimetype]}`, overwrite: false
  });
}

// Deletes a replaced private document. Best effort: a failure only leaves an unused file behind.
export async function deletePrivateDocument(doc) {
  const account = mediaAccounts().find(item => item.cloud_name === doc?.cloud);
  if (!account || !doc.publicId) return;
  await cloudinary.uploader.destroy(doc.publicId, { ...account, resource_type: 'raw', type: 'authenticated', invalidate: true });
}

export async function readPrivateDocument(doc) {
  const account = mediaAccounts().find(item => item.cloud_name === doc.cloud);
  if (!account) throw new Error('Document storage unavailable.');
  const url = cloudinary.url(doc.publicId, { ...account, secure: true, resource_type: 'raw', type: 'authenticated', sign_url: true });
  let response = await fetch(url, { signal: AbortSignal.timeout(15000) }).catch(() => null);
  // Cloudinary accounts block PDF and ZIP delivery through the CDN by default, so PDFs fail above.
  // The signed API download endpoint is not subject to that setting.
  if (!response?.ok) {
    const apiUrl = cloudinary.utils.private_download_url(doc.publicId, '', {
      ...account, resource_type: 'raw', type: 'authenticated', expires_at: Math.floor(Date.now() / 1000) + 300
    });
    response = await fetch(apiUrl, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  }
  if (!response?.ok) throw new Error('Document download unavailable.');
  return Buffer.from(await response.arrayBuffer());
}
