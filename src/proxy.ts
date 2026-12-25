import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

export default async function proxy(
  request: NextRequest,
  event: NextFetchEvent,
) {
  if (process.env.E2E_AUTH_ADAPTER === "enabled") {
    return NextResponse.next();
  }

  const { clerkMiddleware, createRouteMatcher } = await import(
    "@clerk/nextjs/server"
  );
  const isPublicRoute = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)"]);
  const clerkProxy = clerkMiddleware(async (auth, clerkRequest) => {
    if (!isPublicRoute(clerkRequest)) {
      await auth.protect({
        unauthenticatedUrl: new URL("/sign-in", clerkRequest.url).toString(),
      });
    }
  });

  return clerkProxy(request, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/:path*",
  ],
};
