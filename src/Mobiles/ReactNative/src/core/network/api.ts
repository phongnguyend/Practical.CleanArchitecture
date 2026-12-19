import { apiError } from "../../shared/models/record";
import { accessToken, reportUnauthorized } from "../auth/session";
import { config } from "../config/environment";

export async function response(path: string, method = "GET", body?: any, controller = new AbortController()) {
  const timeout = setTimeout(() => controller.abort(), 60000);
  try {
    const token = await accessToken();
    const result = await fetch(config.api + path.replace(/^\//, ""), {
      method,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body && !(body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
      },
      body:
        body instanceof FormData
          ? body
          : body
            ? JSON.stringify(body)
            : undefined,
    });
    if (result.status === 401 && !controller.signal.aborted) {
      reportUnauthorized(token);
    }
    if (!result.ok) {
      const text = await result.text();
      throw new Error(apiError(result.status, text));
    }
    return result;
  } finally {
    clearTimeout(timeout);
  }
}
export async function api(path: string, method = "GET", body?: any, controller?: AbortController) {
  const text = await (await response(path, method, body, controller)).text();
  return text ? JSON.parse(text) : null;
}
