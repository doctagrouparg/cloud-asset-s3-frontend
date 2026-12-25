import { connection } from "next/server";
import { z } from "zod";

const httpUrl = z.url({ protocol: /^https?$/ });

const schema = z.object({
  APP_ENV: z.enum(["local", "develop", "staging", "production"]),
  API_INTERNAL_URL: httpUrl,
  MEDIA_URL: httpUrl,
});

// If a variable is missing or is not valid, the server ends and says which one.
export function readEnv() {
  const result = schema.safeParse(process.env);

  if (!result.success) {
    // These messages name each variable and what it expects, never the value that it has.
    console.error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
    process.exit(1);
  }

  return result.data;
}

// What the pages use. It waits for a request, so Next.js cannot leave the values fixed when it
// compiles: the same image works in every environment.
export async function getEnv() {
  await connection();
  return readEnv();
}
