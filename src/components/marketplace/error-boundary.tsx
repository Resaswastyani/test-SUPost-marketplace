"use client";

import { catchError, type ErrorInfo } from "next/error";
import { CircleAlert, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

function ErrorFallback(
  { title, body }: { title: string; body?: string },
  { retry }: ErrorInfo
) {
  return (
    <div
      role="alert"
      className="flex flex-1 flex-col items-center justify-center rounded-xl bg-white px-6 py-16 text-center shadow-xs"
    >
      <span className="flex size-14 items-center justify-center rounded-full bg-red-50">
        <CircleAlert className="size-7 text-destructive" />
      </span>
      <h3 className="mt-4 text-lg font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {body ?? "Something went wrong while talking to the database. Please try again."}
      </p>
      <Button onClick={() => retry()} size="lg" className="mt-5 font-semibold">
        <RotateCw className="size-4" /> Try again
      </Button>
    </div>
  );
}

/** Component-level error boundary for data sections (listing grid, item detail). */
export const DataErrorBoundary = catchError(ErrorFallback);
