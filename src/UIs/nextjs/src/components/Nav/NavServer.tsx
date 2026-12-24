import { cookies } from "next/headers";
import { PermissionProvider, SectionGuard } from "../../permissions";
import Nav from "./Nav";
import Notification from "../Notification/Notification";

export default async function NavServer({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const isAuthenticated = !!cookieStore.get("access_token")?.value;

  return (
    <>
      <PermissionProvider signedIn={isAuthenticated}>
        <Nav isAuthenticated={isAuthenticated} />
        <main id="main-content" tabIndex={-1}>
          {isAuthenticated ? <SectionGuard>{children}</SectionGuard> : children}
        </main>
      </PermissionProvider>
      {isAuthenticated && <Notification />}
    </>
  );
}
