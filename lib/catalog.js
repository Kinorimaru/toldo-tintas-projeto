export const products = [
  { id: "acrilica-premium", name: "Acrílica Premium", category: "Paredes", size: "18 L", price: 389.9, color: "#cf693c", tag: "Mais vendida", description: "Alta cobertura e acabamento fosco lavável." },
  { id: "emborrachada", name: "Emborrachada Protege+", category: "Fachadas", size: "18 L", price: 529.9, color: "#17324d", tag: "Proteção total", description: "Impermeabiliza e acompanha microfissuras." },
  { id: "esmalte-base-agua", name: "Esmalte Base Água", category: "Madeira e metal", size: "3,6 L", price: 149.9, color: "#bd9f73", tag: "Secagem rápida", description: "Sem cheiro forte e com acabamento acetinado." },
  { id: "massa-corrida", name: "Massa Corrida", category: "Preparação", size: "25 kg", price: 84.9, color: "#e7dfcf", tag: "Parede lisa", description: "Aplicação macia e excelente poder de enchimento." },
  { id: "selador", name: "Selador Acrílico", category: "Preparação", size: "18 L", price: 139.9, color: "#78917d", tag: "Rende mais", description: "Uniformiza a absorção e melhora o rendimento." },
  { id: "kit-pintura", name: "Kit Pintura Completo", category: "Acessórios", size: "7 peças", price: 74.9, color: "#e4a83b", tag: "Pronto para usar", description: "Rolo, bandeja, pincéis, fita e acessórios." }
];

export function findProduct(id) {
  return products.find(product => product.id === id);
}
