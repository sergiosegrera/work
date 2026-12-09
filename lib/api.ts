async function read<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "The agent isn't reachable");
  return data as T;
}

export const get = <T>(url: string) => fetch(url).then(read<T>);

export const post = <T>(url: string, body: object = {}) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(read<T>);

/** A picture of the file, as the system's file browser would draw it. */
export const thumbnailUrl = (projectId: string, path: string) =>
  `/api/projects/${projectId}/thumbnail?path=${encodeURIComponent(path)}`;

export const fileUrl = (projectId: string, path: string, download = false) =>
  `/api/projects/${projectId}/file?path=${encodeURIComponent(path)}${download ? "&download" : ""}`;
