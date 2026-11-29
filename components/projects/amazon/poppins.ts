import localFont from "next/font/local";

export const poppins = localFont({
  src: [
    { path: "./fonts/poppins-latin-400.woff2", weight: "400" },
    { path: "./fonts/poppins-latin-500.woff2", weight: "500" },
    { path: "./fonts/poppins-latin-600.woff2", weight: "600" },
  ],
  preload: false,
  display: "swap",
  variable: "--amazon-poppins",
});
