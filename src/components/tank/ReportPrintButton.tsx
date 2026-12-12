"use client";

import { Printer } from "lucide-react";

export default function ReportPrintButton() {
  return <button type="button" onClick={() => window.print()} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#2458d9] px-4 py-2 text-sm font-medium text-white hover:bg-[#1946b5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"><Printer size={16} aria-hidden="true" />Print / save as PDF</button>;
}
