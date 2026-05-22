const PROD_FUNCTIONS_BASE = 'https://us-central1-quizmatrix-bc2c2.cloudfunctions.net';

/** In dev, Vite proxies /cloud-functions → Cloud Functions (avoids browser CORS). */
export const getFunctionsBaseUrl = () =>
  import.meta.env.DEV ? '/cloud-functions' : PROD_FUNCTIONS_BASE;

export const callCloudFunction = async (name, body, idToken) => {
  const response = await fetch(`${getFunctionsBaseUrl()}/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body || {}),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request to ${name} failed.`);
  }
  return data;
};
