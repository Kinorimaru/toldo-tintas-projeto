import { products as catalogProducts } from "./catalog.js";

export const defaultSiteData = {
  identity: {
    name: "TOLDO",
    subtitle: "TINTAS",
    whatsapp: "5511999999999"
  },
  navigation: {
    products: "Produtos",
    colors: "Cores",
    services: "Serviços",
    contact: "Contato",
    quote: "Orçamento"
  },
  hero: {
    eyebrow: "Cor que acolhe. Qualidade que fica.",
    title: "Sua casa,",
    emphasis: "do seu jeito.",
    description: "Tintas, texturas e orientação de verdade para você acertar na cor, no acabamento e no rendimento.",
    primaryButton: "Ver produtos",
    secondaryButton: "Falar com um especialista",
    proofValue: "+ de 1.200",
    proofLabel: "cores para escolher",
    image: "/images/hero-toldo-tintas.png",
    imageAlt: "Latas de tinta e ferramentas em tons terrosos e azul profundo"
  },
  benefits: [
    { icon: "truck", title: "Entrega na região", description: "Consulte bairros e prazos" },
    { icon: "check", title: "Cor sob medida", description: "Preparamos no sistema tintométrico" },
    { icon: "shield", title: "Compra bem orientada", description: "Do preparo ao acabamento" }
  ],
  productsSection: {
    eyebrow: "Escolhas certeiras",
    title: "O que sua obra precisa",
    description: "Uma seleção direta ao ponto, com produtos para preparar, proteger e transformar cada superfície."
  },
  colorsSection: {
    eyebrow: "Encontre o seu tom",
    title: "Uma cor muda tudo.",
    description: "Leve uma referência — tecido, foto ou objeto — e a gente ajuda a chegar no tom que você imaginou.",
    button: "Quero ajuda com a cor",
    image: "/images/ambiente-terracota.png",
    imageAlt: "Sala acolhedora com parede terracota e decoração em tons naturais",
    swatches: ["#d56d3c", "#d3a650", "#81917c", "#bba98c", "#efdfc4"]
  },
  servicesSection: {
    eyebrow: "Pintura sem dúvida",
    title: "Da primeira demão ao acabamento",
    items: [
      { title: "Cálculo de rendimento", description: "Conte as medidas do ambiente e ajudamos a estimar a quantidade certa, sem sobra exagerada." },
      { title: "Preparação de cores", description: "Milhares de tonalidades preparadas na hora, com repetição fiel quando você precisar." },
      { title: "Orientação técnica", description: "Indicamos fundo, massa, tinta e ferramentas conforme a superfície e o resultado desejado." }
    ]
  },
  contactSection: {
    eyebrow: "Vamos começar?",
    title: "Conte o que você quer transformar.",
    description: "Envie as medidas, fotos ou sua dúvida. Nosso atendimento continua pelo WhatsApp.",
    badge: "Atendimento rápido",
    button: "Chamar no WhatsApp"
  },
  footer: {
    slogan: "Cor certa, acabamento impecável.",
    copyright: "Todos os direitos reservados."
  },
  colors: {
    navy: "#142d46",
    ink: "#182431",
    cream: "#f4efe6",
    paper: "#fbf9f4",
    orange: "#d96535",
    sage: "#81917c",
    green: "#1b8b5a"
  },
  products: catalogProducts.map(product => ({ ...product, active: true }))
};

export function cloneDefaultSiteData() {
  return JSON.parse(JSON.stringify(defaultSiteData));
}
