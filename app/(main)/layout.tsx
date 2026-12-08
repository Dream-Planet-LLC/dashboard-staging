"use client";
import Navbar from "@/components/Navbar";
import Sidebar from "@/components/Sidebar";
import LoadingState from "@/components/LoadingState";
import { SalesWorkspace } from "@/components/sales/SalesWorkspace";
import { cn } from "@/lib/utils";
import { RootState } from "@/redux/store";
import { AeonikFont, RecoletaFont } from "@/utils/customFonts";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";

const MainLayout = ({ children }: { children: React.ReactNode }) => {
  const user = useSelector((state: RootState) => state.admin.loggedInUser);
  const router = useRouter();
  const pathname = usePathname();
  const isSalesRoute = ["/orders", "/listings", "/categories", "/shipping"].some((route) => pathname === route || pathname.startsWith(`${route}/`));
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isRouteLoading, setIsRouteLoading] = useState(false);
  const [routeLoadingMessage, setRouteLoadingMessage] = useState("Loading...");
  const contentScroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user?.id) {
      router.push("/login");
    }
  }, [user, router]);
  useEffect(() => {
    setIsRouteLoading(false);
    contentScroller.current?.scrollTo({ top: 0, left: 0 });
  }, [pathname]);
  useEffect(() => {
    if (!isRouteLoading) return;
    const timer = setTimeout(() => {
      setIsRouteLoading(false);
    }, 800);
    return () => clearTimeout(timer);
  }, [isRouteLoading]);

  return (
    <div className={`${AeonikFont.className} ${RecoletaFont.variable} relative h-dvh overflow-hidden`}>
      <div className="flex h-full min-h-0 min-w-0 flex-col px-4">
        <Navbar onMenuToggle={() => setIsSidebarOpen(true)} />
        <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          <div className="hidden h-full w-[210px] shrink-0 overflow-hidden border-r py-4 md:flex">
            <div className="h-full min-h-0 w-full">
              <Sidebar
                onNavigate={(label) => {
                  setRouteLoadingMessage(`Loading ${label.toLowerCase()}...`);
                  setIsRouteLoading(true);
                }}
              />
            </div>
          </div>




          <div
            className={cn(
              "fixed inset-0 z-40 overflow-hidden md:hidden transition-opacity duration-200",
              isSidebarOpen
                ? "opacity-100 pointer-events-auto"
                : "opacity-0 pointer-events-none"
            )}
          >
            <button
              type="button"
              className="absolute inset-0 bg-black/40"
              aria-label="Close menu"
              onClick={() => setIsSidebarOpen(false)}
            />
            <div
              className={cn(
                "absolute left-0 top-0 h-full w-[270px] bg-white shadow-xl transition-transform duration-300",
                isSidebarOpen ? "translate-x-0" : "-translate-x-full"
              )}
            >
              <div className="h-full min-h-0 py-4">
                <Sidebar
                  onNavigate={(label) => {
                    setIsSidebarOpen(false);
                    setRouteLoadingMessage(`Loading ${label.toLowerCase()}...`);
                    setIsRouteLoading(true);
                  }}
                />
              </div>
            </div>
          </div>
          <div ref={contentScroller} data-dashboard-scroll className="min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain p-5">
            <SalesWorkspace enabled={isSalesRoute}>{isRouteLoading ? (
              <div className="flex min-h-[60vh] items-center justify-center">
                <LoadingState message={routeLoadingMessage} />
              </div>
            ) : (
              children
            )}</SalesWorkspace>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MainLayout;
