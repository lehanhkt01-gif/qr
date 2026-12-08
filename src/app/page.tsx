import { getSessionUser } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { QrStudioClient } from "@/components/QrStudioClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://qr.easupso.com";

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} />
      <main className="flex-1">
        <QrStudioClient isAuthenticated={Boolean(user)} appUrl={appUrl} />
      </main>
    </div>
  );
}

