// Checks a token. Only after this may we believe what is written in it
import { createRemoteJWKSet, errors, jwtVerify } from "jose"; // the library that knows how seals work
import { ApiError } from "../api-error.js";

// Our realm. From .env, because on a real server it's another address
const issuer = process.env.OIDC_ISSUER;
// Stop now with a clear message, instead of refusing every login later
if (!issuer) throw new Error("OIDC_ISSUER is not set. Add it to the root .env");

// Keycloak shows its public keys at this address. jose gets them at the first token
// and keeps them, so we don't call Keycloak for every request
const publicKeys = createRemoteJWKSet(
  new URL(`${issuer}/protocol/openid-connect/certs`),
);

export async function checkToken(token: string) {
  try {
    // Checks the seal and the end time (exp), plus the three things below
    const { payload } = await jwtVerify(token, publicKeys, {
      issuer, // made by OUR realm, not by another one
      // BLANK 1: who must this token be for? You saw the word in Finn's token (aud)
      audience: "supply-hub-api",
      algorithms: ["RS256"], // only this kind of seal, so nobody can choose a weaker one
    });
    return payload; // the facts, and now we may believe them
  } catch (error) {
    // Did we fail to get the public keys? Then the token may be fine and the problem is ours: a 500
    const keysMissing =
      error instanceof errors.JWKSTimeout ||
      (error as { code?: string }).code === "ERR_JOSE_GENERIC";
    if (keysMissing || !(error instanceof errors.JOSEError)) throw error;
    // Wrong seal, too old, or not for us. We don't say which one, because that only helps a cheater
    // BLANK 2: which status code means "I don't know who you are"?
    throw new ApiError(
      401,
      "Please log in: this token is not valid, or it has ended",
    );
  }
}
