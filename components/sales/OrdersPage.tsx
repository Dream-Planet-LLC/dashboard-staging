"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { DesignIcon } from "./DesignIcon";
import PlatformOrders from "./PlatformOrders";
import ThirdPartyOrders from "./ThirdPartyOrders";
import { PageTitle, PageSubtitle } from "@/components/PageHeading";
import { useOrdersDashboard } from "@/hooks/useOrdersDashboard";
import { CatalogRequestState } from "./CatalogRequestState";


export default function OrdersPage() {
  const { tab, setTab, thirdPartySource, onSource, statistics, platformTotal, view, categoryQuery } = useOrdersDashboard();
  const stats = [
    { label: "Total orders", value: statistics?.total_orders, icon: "package" },
    { label: "Processing", value: statistics?.total_processing_orders, icon: "hourglass" },
    { label: "In transit", value: statistics?.total_in_transit_orders, icon: "truck-orange" },
  ];

  return <div className="INT400 space-y-5 pb-10 text-[14px] leading-6 text-[#111810]">
    <header>
      <PageTitle>Orders</PageTitle>
      <PageSubtitle>View customer orders, purchased items and delivery progress.</PageSubtitle>
    </header>
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList aria-label="Order management" className="flex h-[41px] w-full justify-start gap-6 overflow-x-auto overflow-y-hidden rounded-none border-b border-[#F1F1F1] bg-transparent p-0 sm:gap-10">
        {[{ value: "platform", label: `Platform managed (${platformTotal?.toLocaleString() ?? "…"})` }, { value: "third-party", label: "Third-party" }].map(item => <TabsTrigger key={item.value} value={item.value} className="INT500 relative h-full shrink-0 rounded-none px-0 pb-4 pt-0 text-[16px] font-medium leading-6 tracking-[-0.015em] text-[#A4A4A4] shadow-none data-[state=active]:bg-transparent data-[state=active]:text-[#111810] data-[state=active]:shadow-none after:absolute after:bottom-0 after:left-0 after:h-px after:w-full data-[state=active]:after:bg-[#F75803]">{item.label}</TabsTrigger>)}
      </TabsList>
      <div className="mb-8 mt-5 grid grid-cols-3 gap-3 sm:gap-0">
        {stats.map((stat, index) => <div key={stat.label} className={cn("min-w-0", index > 0 && "border-l border-[#E4E4E4] pl-3")}>
          <p className="flex flex-wrap items-center gap-1.5 text-[#5B5B5B] tracking-[-0.018em]">{stat.label}<DesignIcon namespace="orders" name={stat.icon} size={16} /></p>
          <p className="INT500 mt-1 text-[28px] font-medium leading-8 tracking-[-0.02em]">{stat.value?.toLocaleString() ?? "—"}</p>
        </div>)}
      </div>
      <CatalogRequestState error={categoryQuery.error ? `Category filters: ${categoryQuery.error}` : ""} retry={categoryQuery.reload} compact />
      <TabsContent value="platform" className="m-0"><PlatformOrders {...view} /></TabsContent>
      <TabsContent value="third-party" className="m-0"><ThirdPartyOrders {...view} source={thirdPartySource} onSource={onSource} /></TabsContent>
    </Tabs>
  </div>;
}
