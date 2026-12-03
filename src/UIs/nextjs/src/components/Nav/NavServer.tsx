import { cookies } from "next/headers";
import Nav from "./Nav";
import Notification from "../Notification/Notification";

export default async function NavServer() {
  const cookieStore = await cookies();
  const isAuthenticated = !!cookieStore.get("access_token")?.value;

  return (
    <>
      <Nav isAuthenticated={isAuthenticated} />
      {isAuthenticated && <Notification />}
    </>
  );
}
