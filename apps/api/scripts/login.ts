// Gets a real token from Keycloak for one of our practice users, for the try scripts
const tokens = new Map<string, string>(); // so that each user logs in only once per run

export async function login(username: string): Promise<string> {
  const known = tokens.get(username);
  if (known) return known;
  const answer = await fetch(`${process.env.OIDC_ISSUER}/protocol/openid-connect/token`, {
    method: "POST",
    // URLSearchParams = the same form that curl -d sends
    body: new URLSearchParams({
      grant_type: "password", // only for practice, like this morning
      client_id: "supply-hub-web",
      username,
      password: process.env.PRACTICE_USER_PASSWORD ?? "",
    }),
  });
  const json = await answer.json();
  // Stop with Keycloak's own words, or the next line would hide the reason
  if (!answer.ok) throw new Error(`Login of ${username} failed: ${json.error_description ?? json.error}`);
  tokens.set(username, json.access_token);
  return json.access_token;
}
