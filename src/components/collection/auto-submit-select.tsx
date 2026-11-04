"use client";

import type { ComponentProps } from "react";

/** A select that applies its form as soon as a choice is made. */
export function AutoSubmitSelect(props: ComponentProps<"select">) {
  return <select {...props} onChange={(event) => event.currentTarget.form?.requestSubmit()} />;
}
