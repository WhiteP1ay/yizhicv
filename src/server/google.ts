import "server-only";

export type GoogleProfile = {
  providerUserId: string;
  name: string;
  avatarUrl: string | null;
};

function httpsUrl(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function fetchGoogleProfile(
  code: string,
  redirectUri: string,
  clientId: string,
  clientSecret: string,
): Promise<GoogleProfile | null> {
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) return null;

  const tokenPayload: { access_token?: string } = await tokenResponse
    .json()
    .catch(() => ({}));
  if (!tokenPayload.access_token) return null;

  const userResponse = await fetch(
    "https://openidconnect.googleapis.com/v1/userinfo",
    {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${tokenPayload.access_token}`,
      },
    },
  );
  if (!userResponse.ok) return null;

  const user: {
    sub?: string;
    name?: string | null;
    email?: string | null;
    picture?: string | null;
  } = await userResponse.json().catch(() => ({}));
  if (typeof user.sub !== "string" || !user.sub) return null;

  const fallbackName = user.email?.split("@")[0]?.trim() || "Google 用户";
  const name = user.name?.trim() || fallbackName;
  return {
    providerUserId: user.sub,
    name,
    avatarUrl: httpsUrl(user.picture),
  };
}
