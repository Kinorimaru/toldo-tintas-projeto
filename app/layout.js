import "./globals.css";

export const metadata = {
  title: "Toldo Tintas | Sua casa, do seu jeito",
  description: "Tintas, acessórios e orientação para transformar seus ambientes.",
  metadataBase: new URL("https://toldo-tintas.toldo-tintas.workers.dev"),
  openGraph: {
    title: "Toldo Tintas",
    description: "Cor certa, acabamento impecável.",
    images: ["/images/hero-toldo-tintas.png"]
  }
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4efe6"
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
