import { cookies } from "next/headers";
import Diagnostics from "@/containers/Admin/Diagnostics";
import { decrypt } from "@/lib/crypto";
import { tokenTimes } from "@/lib/tokenTimes";

export default async function DiagnosticsPage() {
  const store = await cookies();
  async function read(name: string) {
    const value = store.get(name)?.value;
    return value ? decrypt(value).catch(() => undefined) : undefined;
  }
  const access = await read("access_token");
  const refresh = await read("refresh_token");
  const expires = Number(store.get("access_expires_at")?.value);
  return <Diagnostics tokens={tokenTimes(access, refresh, access && Number.isFinite(expires) ? expires : undefined)} />;
}
