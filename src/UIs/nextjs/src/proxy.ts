import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decrypt } from "@/lib/crypto";

export async function proxy(request: NextRequest) {
  const encryptedToken = request.cookies.get("access_token")?.value;
  if (!encryptedToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (request.nextUrl.pathname.startsWith("/hubs/notification")) {
    const path = request.nextUrl.pathname;
    if (path !== "/hubs/notification" && path !== "/hubs/notification/negotiate") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const origin = request.headers.get("origin");
    const expectedOrigin = new URL(process.env.NEXT_PUBLIC_CURRENT_URL || "http://localhost:3000/").origin;
    if (origin && origin !== expectedOrigin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    let token: string;
    try {
      token = await decrypt(encryptedToken);
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const endpoint = process.env.NOTIFICATION_ENDPOINT ||
      `${(process.env.NEXT_PUBLIC_RESOURCE_SERVER_ENDPOINT || "https://localhost:44312").replace(/\/$/, "")}/hubs/notification`;
    const target = new URL(endpoint.replace(/\/$/, "") + (path.endsWith("/negotiate") ? "/negotiate" : ""));
    target.search = request.nextUrl.search;
    target.searchParams.delete("access_token");
    const headers = new Headers(request.headers);
    headers.delete("cookie");
    headers.set("authorization", `Bearer ${token}`);
    return NextResponse.rewrite(target, { request: { headers } });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*", "/hubs/notification/:path*"],
};
