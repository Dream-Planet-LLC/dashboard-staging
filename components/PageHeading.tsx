import { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

// Page typography matches the Engagement Overview reference.
export function PageTitle({ as: Title = "h1", className, ...props }: HTMLAttributes<HTMLHeadingElement> & { as?: "h1" | "h2" }) {
  return <Title {...props} className={cn(className, "INT500 text-[24px] font-medium leading-8 tracking-normal text-[#111810]")} />;
}

export function PageSubtitle({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p {...props} className={cn(className, "INT400 mt-1 text-[14px] font-normal leading-6 tracking-normal text-[#A4A4A4]")} />;
}
