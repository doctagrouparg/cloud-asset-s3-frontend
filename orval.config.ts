import { defineConfig } from "orval";

// The version of the API whose contract the dashboard uses. To move to another one, change it here and
// run "pnpm run api". There is still no published version: until then it is a commit, and after it, a
// tag like v1.5.0.
const version = "fe0e2c7544c2fa37997ea7d0cb714154a468297c";

export const contract = `https://raw.githubusercontent.com/doctagrouparg/cloud-asset-s3-backend/${version}/openapi.json`;

export default defineConfig({
  api: {
    input: contract,
    output: {
      target: "api/client.ts",
      client: "fetch",
      formatter: "biome",
      override: {
        // Every call goes through it. An answer with an error is thrown, so each call returns only
        // what the API sends when it goes well.
        mutator: { path: "lib/request.ts", name: "request" },
        fetch: { includeHttpResponseReturnType: false },
        enumGenerationType: "union",
      },
    },
  },
});
