/** Read one of the site's own replies, or throw the message it gave. */
export async function ask<T>(url: string, post?: unknown): Promise<T> {
  const response = await fetch(url, post === undefined ? undefined : {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(post),
  }).catch(() => null);
  if (!response) throw new Error("That didn't go through. Check your connection and try again.");
  const reply = await response.json().catch(() => null);
  if (!response.ok || !reply) throw new Error(reply?.error ?? "That didn't work. Try again.");
  return reply;
}
