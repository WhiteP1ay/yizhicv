import "client-only";

export async function releaseStoredImage(src: string) {
  try {
    const response = await fetch("/api/uploads", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ src }),
    });
    return response.ok || response.status === 404;
  } catch {
    return false;
  }
}
