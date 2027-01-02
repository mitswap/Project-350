"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export const PrintButton = () => (
  <Button className="self-start print:hidden" onClick={() => window.print()}>
    <Printer aria-hidden /> Print or save as PDF
  </Button>
);
