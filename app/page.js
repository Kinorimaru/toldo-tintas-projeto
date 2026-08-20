"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import Storefront from "./Storefront";

const fallbackProducts = [
  { id: "acrilica-premium", name: "Acrílica Premium", category: "Paredes", size: "18 L", price: 389.9, color: "#cf693c", tag: "Mais vendida", description: "Alta cobertura e acabamento fosco lavável." },
  { id: "emborrachada", name: "Emborrachada Protege+", category: "Fachadas", size: "18 L", price: 529.9, color: "#17324d", tag: "Proteção total", description: "Impermeabiliza e acompanha microfissuras." },
  { id: "esmalte-base-agua", name: "Esmalte Base Água", category: "Madeira e metal", size: "3,6 L", price: 149.9, color: "#bd9f73", tag: "Secagem rápida", description: "Sem cheiro forte e com acabamento acetinado." },
  { id: "massa-corrida", name: "Massa Corrida", category: "Preparação", size: "25 kg", price: 84.9, color: "#e7dfcf", tag: "Parede lisa", description: "Aplicação macia e excelente poder de enchimento." },
  { id: "selador", name: "Selador Acrílico", category: "Preparação", size: "18 L", price: 139.9, color: "#78917d", tag: "Rende mais", description: "Uniformiza a absorção e melhora o rendimento." },
  { id: "kit-pintura", name: "Kit Pintura Completo", category: "Acessórios", size: "7 peças", price: 74.9, color: "#e4a83b", tag: "Pronto para usar", description: "Rolo, bandeja, pincéis, fita e acessórios." }
];

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function Icon({ name }) {
  const icons = {
    arrow: <><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></>,
    cart: <><circle cx="9" cy="20" r="1"/><circle cx="19" cy="20" r="1"/><path d="M3 4h2l2.4 10.4a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.6L21 7H6"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16"/></>,
    minus: <path d="M5 12h14"/>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/></>,
    truck: <><path d="M10 17h4V5H2v12h3"/><path d="M14 9h4l4 4v4h-3"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="17.5" r="2.5"/></>,
    whatsapp: <><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.8-.9L3 20.5l1.5-5a8.5 8.5 0 1 1 16.5-4Z"/><path d="M8.2 8.2c.2 3.7 2 5.5 5.6 5.7"/></>
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>;
}

function LegacyHome() {
  const [products, setProducts] = useState(fallbackProducts);
  const [cart, setCart] = useState({});
  const [category, setCategory] = useState("Todos");
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/products").then(r => r.ok ? r.json() : Promise.reject()).then(data => setProducts(data.products)).catch(() => {});
  }, []);

  const categories = ["Todos", ...new Set(products.map(p => p.category))];
  const visible = category === "Todos" ? products : products.filter(p => p.category === category);
  const items = products.filter(p => cart[p.id]).map(p => ({ ...p, quantity: cart[p.id] }));
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const whatsappBase = useMemo(() => {
    const number = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "5511999999999";
    return `https://wa.me/${number.replace(/\D/g, "")}`;
  }, []);

  function add(product) {
    setCart(current => ({ ...current, [product.id]: (current[product.id] || 0) + 1 }));
    setNotice(`${product.name} foi para o orçamento.`);
    setTimeout(() => setNotice(""), 2200);
  }

  function change(id, delta) {
    setCart(current => {
      const next = Math.max(0, (current[id] || 0) + delta);
      const updated = { ...current, [id]: next };
      if (!next) delete updated[id];
      return updated;
    });
  }

  async function checkout() {
    if (!items.length) return;
    const payload = { items: items.map(({ id, quantity }) => ({ id, quantity })) };
    let url;
    try {
      const response = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!response.ok) throw new Error();
      url = (await response.json()).whatsappUrl;
    } catch {
      const lines = items.map(i => `• ${i.quantity}x ${i.name} (${i.size}) — ${money.format(i.price * i.quantity)}`);
      const message = `Olá, Toldo Tintas! Gostaria de confirmar este orçamento:\n\n${lines.join("\n")}\n\nTotal estimado: ${money.format(total)}`;
      url = `${whatsappBase}?text=${encodeURIComponent(message)}`;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <>
      <header className="site-header">
        <a className="brand" href="#inicio" aria-label="Toldo Tintas — início">
          <span className="brand-mark"><i/><i/><i/></span>
          <span><b>TOLDO</b><small>TINTAS</small></span>
        </a>
        <nav className={menu ? "nav open" : "nav"} aria-label="Navegação principal">
          <a href="#produtos" onClick={() => setMenu(false)}>Produtos</a>
          <a href="#cores" onClick={() => setMenu(false)}>Cores</a>
          <a href="#servicos" onClick={() => setMenu(false)}>Serviços</a>
          <a href="#contato" onClick={() => setMenu(false)}>Contato</a>
        </nav>
        <div className="header-actions">
          <button className="menu-button" onClick={() => setMenu(!menu)} aria-label="Abrir menu"><Icon name="menu"/></button>
          <button className="cart-button" onClick={() => setDrawer(true)} aria-label={`Abrir orçamento com ${count} itens`}>
            <Icon name="cart"/><span>Orçamento</span>{count > 0 && <b>{count}</b>}
          </button>
        </div>
      </header>

      <main id="inicio">
        <section className="hero">
          <Image src="/images/hero-toldo-tintas.png" alt="Latas de tinta e ferramentas em tons terrosos e azul profundo" fill priority sizes="100vw" />
          <div className="hero-overlay"/>
          <div className="hero-content">
            <span className="eyebrow">Cor que acolhe. Qualidade que fica.</span>
            <h1>Sua casa,<br/><em>do seu jeito.</em></h1>
            <p>Tintas, texturas e orientação de verdade para você acertar na cor, no acabamento e no rendimento.</p>
            <div className="hero-cta">
              <a className="button primary" href="#produtos">Ver produtos <Icon name="arrow"/></a>
              <a className="text-link" href={`${whatsappBase}?text=${encodeURIComponent("Olá, Toldo Tintas! Preciso de ajuda para escolher uma tinta.")}`} target="_blank" rel="noreferrer">Falar com um especialista</a>
            </div>
          </div>
          <div className="hero-proof"><strong>+ de 1.200</strong><span>cores para escolher</span></div>
        </section>

        <section className="benefits" aria-label="Benefícios">
          <article><span><Icon name="truck"/></span><div><b>Entrega na região</b><small>Consulte bairros e prazos</small></div></article>
          <article><span><Icon name="check"/></span><div><b>Cor sob medida</b><small>Preparamos no sistema tintométrico</small></div></article>
          <article><span><Icon name="shield"/></span><div><b>Compra bem orientada</b><small>Do preparo ao acabamento</small></div></article>
        </section>

        <section className="products-section" id="produtos">
          <div className="section-heading">
            <div><span className="eyebrow dark">Escolhas certeiras</span><h2>O que sua obra precisa</h2></div>
            <p>Uma seleção direta ao ponto, com produtos para preparar, proteger e transformar cada superfície.</p>
          </div>
          <div className="filters" role="group" aria-label="Filtrar produtos">
            {categories.map(item => <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}
          </div>
          <div className="product-grid">
            {visible.map((product, index) => (
              <article className="product-card" key={product.id}>
                <div className="product-visual" style={{ "--paint": product.color }}>
                  <span>{product.tag}</span>
                  <div className="paint-can"><i/><b>T</b><small>{product.category}</small></div>
                  <div className="paint-stroke"/>
                </div>
                <div className="product-info">
                  <small>{product.category} · {product.size}</small>
                  <h3>{product.name}</h3>
                  <p>{product.description}</p>
                  <div><strong>{money.format(product.price)}</strong><button onClick={() => add(product)} aria-label={`Adicionar ${product.name}`}><Icon name="plus"/></button></div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="color-section" id="cores">
          <div className="color-copy">
            <span className="eyebrow">Encontre o seu tom</span>
            <h2>Uma cor muda tudo.</h2>
            <p>Leve uma referência — tecido, foto ou objeto — e a gente ajuda a chegar no tom que você imaginou.</p>
            <div className="swatches" aria-label="Paleta de cores de exemplo"><i/><i/><i/><i/><i/></div>
            <a href={`${whatsappBase}?text=${encodeURIComponent("Olá! Quero ajuda para encontrar a cor ideal para meu ambiente.")}`} target="_blank" rel="noreferrer" className="button light">Quero ajuda com a cor <Icon name="arrow"/></a>
          </div>
          <div className="color-image">
            <Image src="/images/ambiente-terracota.png" alt="Sala acolhedora com parede terracota e decoração em tons naturais" fill sizes="(max-width: 800px) 100vw, 50vw" />
          </div>
        </section>

        <section className="services" id="servicos">
          <span className="eyebrow dark">Pintura sem dúvida</span><h2>Da primeira demão ao acabamento</h2>
          <div className="service-grid">
            <article><b>01</b><h3>Cálculo de rendimento</h3><p>Conte as medidas do ambiente e ajudamos a estimar a quantidade certa, sem sobra exagerada.</p></article>
            <article><b>02</b><h3>Preparação de cores</h3><p>Milhares de tonalidades preparadas na hora, com repetição fiel quando você precisar.</p></article>
            <article><b>03</b><h3>Orientação técnica</h3><p>Indicamos fundo, massa, tinta e ferramentas conforme a superfície e o resultado desejado.</p></article>
          </div>
        </section>

        <section className="contact" id="contato">
          <div><span className="eyebrow">Vamos começar?</span><h2>Conte o que você quer transformar.</h2><p>Envie as medidas, fotos ou sua dúvida. Nosso atendimento continua pelo WhatsApp.</p></div>
          <a className="whatsapp-cta" href={`${whatsappBase}?text=${encodeURIComponent("Olá, Toldo Tintas! Quero começar um orçamento.")}`} target="_blank" rel="noreferrer"><span><Icon name="whatsapp"/></span><div><small>Atendimento rápido</small><b>Chamar no WhatsApp</b></div><Icon name="arrow"/></a>
        </section>
      </main>

      <footer>
        <a className="brand footer-brand" href="#inicio"><span className="brand-mark"><i/><i/><i/></span><span><b>TOLDO</b><small>TINTAS</small></span></a>
        <p>Cor certa, acabamento impecável.</p>
        <small>© {new Date().getFullYear()} Toldo Tintas. Todos os direitos reservados.</small>
      </footer>

      {drawer && <div className="drawer-backdrop" onMouseDown={() => setDrawer(false)}>
        <aside className="drawer" onMouseDown={e => e.stopPropagation()} aria-label="Seu orçamento">
          <div className="drawer-header"><div><small>Seu orçamento</small><h2>{count} {count === 1 ? "item" : "itens"}</h2></div><button onClick={() => setDrawer(false)} aria-label="Fechar">×</button></div>
          <div className="drawer-items">
            {!items.length && <div className="empty-cart"><Icon name="cart"/><h3>Seu orçamento está vazio</h3><p>Adicione os produtos e fale com a gente pelo WhatsApp.</p></div>}
            {items.map(item => <article key={item.id}><span style={{ background: item.color }}/><div><small>{item.size}</small><b>{item.name}</b><em>{money.format(item.price * item.quantity)}</em></div><div className="quantity"><button onClick={() => change(item.id, -1)}><Icon name="minus"/></button><b>{item.quantity}</b><button onClick={() => change(item.id, 1)}><Icon name="plus"/></button></div></article>)}
          </div>
          {items.length > 0 && <div className="drawer-footer"><div><span>Total estimado</span><strong>{money.format(total)}</strong></div><small>Valores sujeitos à confirmação de estoque e condições de pagamento.</small><button className="button whatsapp" onClick={checkout}><Icon name="whatsapp"/> Enviar pelo WhatsApp</button></div>}
        </aside>
      </div>}
      {notice && <div className="toast" role="status"><Icon name="check"/>{notice}</div>}
    </>
  );
}

export default Storefront;
