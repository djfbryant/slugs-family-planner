import type { Metadata, Viewport } from "next";
import { shouldRenderClerkAuthUI } from "@/auth/viewer-gate";
import "./globals.css";

export const metadata: Metadata = {
  title: "Family Planner",
  description: "Read-only household dashboard for upcoming Events.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const themeInitScript = `
(() => {
  const storageKey = "family-planner-theme";
  const fallbackTheme = "system";
  try {
    const savedTheme = window.localStorage.getItem(storageKey);
    const theme =
      savedTheme === "light" || savedTheme === "dark" || savedTheme === "system"
        ? savedTheme
        : fallbackTheme;
    document.documentElement.dataset.theme = theme;
  } catch {
    document.documentElement.dataset.theme = fallbackTheme;
  }
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let content = children;

  if (shouldRenderClerkAuthUI()) {
    const { ClerkProvider } = await import("@clerk/nextjs");
    content = (
      <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-up">
        {children}
      </ClerkProvider>
    );
  }

  return (
    <html lang="en" data-theme="system" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>{content}</body>
    </html>
  );
}
