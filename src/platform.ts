// A separate Vite mode keeps the browser and standalone HTML free of native plugins.
export const mobile =
  import.meta.env.MODE === "native" ? import("./native") : undefined;
