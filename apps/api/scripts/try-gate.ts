// Goes through the gate (port 8000), not straight to the API.
// So the API (window A) and Kong must be running
import { login } from "./login.js";

const gate = "http://localhost:8000";

// Sends one question and prints the answer in one line
async function ask(
  name: string,
  path: string,
  headers: Record<string, string> = {},
) {
  const answer = await fetch(gate + path, { headers });
  const json = await answer.json();
  // Our own errors carry the number in the body. A good answer has it only in the header
  const number = json.requestId ?? answer.headers.get("X-Request-Id");
  console.log(`${name}: ${answer.status} | ${number}`);
}

const badge = { Authorization: `Bearer ${await login("fast-feet")}` };

await ask("1 No token              ", "/purchase-orders");
await ask("2 Finn                  ", "/purchase-orders", badge);
await ask("3 No token, own number  ", "/purchase-orders", {
  "X-Request-Id": "hello",
});
await ask("4 /health               ", "/health");

// 70 visits at once, without a token. We only count which codes come back
const codes = await Promise.all(
  Array.from(
    { length: 70 },
    async () => (await fetch(`${gate}/purchase-orders`)).status,
  ),
);
const count = (code: number) => codes.filter((c) => c === code).length;
console.log(
  `5 70 visits, very fast  : 401: ${count(401)} times, 429: ${count(429)} times`,
);
