"use client";
import { RootState } from "@/redux/store";
import { Menu } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import React from "react";
import { useSelector } from "react-redux";
import { getLandingRoute } from "@/constants/permission";

type NavbarProps = {
  onMenuToggle?: () => void;
};

const Navbar = ({ onMenuToggle }: NavbarProps) => {
  const router = useRouter();
  const user = useSelector((state: RootState) => state.admin.loggedInUser);

  return (
    <div className="sticky top-0 z-30 flex min-w-0 shrink-0 items-center justify-between gap-4 border-b bg-white pt-[40px] pb-4">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuToggle}
          className="md:hidden p-2 -ml-2 rounded-md border border-transparent hover:bg-[#F7F7F7]"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5 text-[#111810]" />
        </button>
        <div
          className="cursor-pointer"
          onClick={() => {
            router.push(getLandingRoute(user.permissions));
          }}
        >
          <Image
            src={"/DASHBOARDASSETS/LOGO/DASHBOARD LOGO.svg"}
            width={184}
            height={24}
            alt="Logo"
            className="h-auto w-[128px] sm:w-[184px]"
          />
        </div>
      </div>
      <div className="flex shrink-0 items-center space-x-1">
        <div className="flex items-center space-x-3">
          <Image
            src={"/DASHBOARDASSETS/ICONS/NOTIFICATION [TOP BAR].svg"}
            width={24}
            height={24}
            alt="notificationIcon"
          />
          <Image
            src={"/DASHBOARDASSETS/ICONS/PROFILE [TOP BAR].svg"}
            width={24}
            height={24}
            alt="profileIcon"
          />
        </div>

        <h2 className="hidden max-w-[200px] truncate text-[14px] leading-[16.8px] sm:block">{user?.first_name} {user?.last_name}</h2>
      </div>
    </div>
  );
};

export default Navbar;
