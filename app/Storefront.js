"use client";

import { useEffect, useMemo, useState } from "react";
import { defaultSiteData } from "@/lib/site-defaults";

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

function Brand({ site, footer = false }) {
  return <a className={`brand${footer ? " footer-brand" : ""}`} href="#inicio" aria-label={`${site.identity.name} ${site.identity.subtitle} — início`}>
    <span className="brand-mark"><i/><i/><i/></span><span><b>{site.identity.name}</b><small>{site.identity.subtitle}</small></span>
  </a>;
}

export default function Storefront() {
  const [site, setSite] = useState(defaultSiteData);
  const [cart, setCart] = useState({});
  const [category, setCategory] = useState("Todos");
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/site").then(response => response.ok ? response.json() : Promise.reject()).then(data => setSite(data.site)).catch(() => {});
  }, []);

  const products = site.products.filter(product => product.active !== false);
  const categories = ["Todos", ...new Set(products.map(product => product.category))];
  const visible = category === "Todos" ? products : products.filter(product => product.category === category);
  const items = products.filter(product => cart[product.id]).map(product => ({ ...product, quantity: cart[product.id] }));
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const whatsappBase = useMemo(() => `https://wa.me/${String(site.identity.whatsapp).replace(/\D/g, "")}`, [site.identity.whatsapp]);
  const theme = {
    "--navy": site.colors.navy, "--ink": site.colors.ink, "--cream": site.colors.cream,
    "--paper": site.colors.paper, "--orange": site.colors.orange, "--sage": site.colors.sage, "--green": site.colors.green
  };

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
      const lines = items.map(item => `• ${item.quantity}x ${item.name} (${item.size}) — ${money.format(item.price * item.quantity)}`);
      const message = `Olá, ${site.identity.name} ${site.identity.subtitle}! Gostaria de confirmar este orçamento:\n\n${lines.join("\n")}\n\nTotal estimado: ${money.format(total)}`;
      url = `${whatsappBase}?text=${encodeURIComponent(message)}`;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return <div className="storefront" style={theme}>
    <header className="site-header">
      <Brand site={site}/>
      <nav className={menu ? "nav open" : "nav"} aria-label="Navegação principal">
        <a href="#produtos" onClick={() => setMenu(false)}>{site.navigation.products}</a><a href="#cores" onClick={() => setMenu(false)}>{site.navigation.colors}</a><a href="#servicos" onClick={() => setMenu(false)}>{site.navigation.services}</a><a href="#contato" onClick={() => setMenu(false)}>{site.navigation.contact}</a>
      </nav>
      <div className="header-actions"><button className="menu-button" onClick={() => setMenu(!menu)} aria-label="Abrir menu"><Icon name="menu"/></button><button className="cart-button" onClick={() => setDrawer(true)} aria-label={`Abrir orçamento com ${count} itens`}><Icon name="cart"/><span>{site.navigation.quote}</span>{count > 0 && <b>{count}</b>}</button></div>
    </header>

    <main id="inicio">
      <section className="hero"><img className="dynamic-cover" src={site.hero.image} alt={site.hero.imageAlt}/><div className="hero-overlay"/><div className="hero-content"><span className="eyebrow">{site.hero.eyebrow}</span><h1>{site.hero.title}<br/><em>{site.hero.emphasis}</em></h1><p>{site.hero.description}</p><div className="hero-cta"><a className="button primary" href="#produtos">{site.hero.primaryButton} <Icon name="arrow"/></a><a className="text-link" href={`${whatsappBase}?text=${encodeURIComponent(`Olá, ${site.identity.name} ${site.identity.subtitle}! Preciso de ajuda para escolher uma tinta.`)}`} target="_blank" rel="noreferrer">{site.hero.secondaryButton}</a></div></div><div className="hero-proof"><strong>{site.hero.proofValue}</strong><span>{site.hero.proofLabel}</span></div></section>

      <section className="benefits" aria-label="Benefícios">{site.benefits.map((benefit, index) => <article key={index}><span><Icon name={benefit.icon}/></span><div><b>{benefit.title}</b><small>{benefit.description}</small></div></article>)}</section>

      <section className="products-section" id="produtos"><div className="section-heading"><div><span className="eyebrow dark">{site.productsSection.eyebrow}</span><h2>{site.productsSection.title}</h2></div><p>{site.productsSection.description}</p></div><div className="filters" role="group" aria-label="Filtrar produtos">{categories.map(item => <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div><div className="product-grid">{visible.map(product => <article className="product-card" key={product.id}><div className="product-visual" style={{ "--paint": product.color }}><span>{product.tag}</span><div className="paint-can"><i/><b>T</b><small>{product.category}</small></div><div className="paint-stroke"/></div><div className="product-info"><small>{product.category} · {product.size}</small><h3>{product.name}</h3><p>{product.description}</p><div><strong>{money.format(product.price)}</strong><button onClick={() => add(product)} aria-label={`Adicionar ${product.name}`}><Icon name="plus"/></button></div></div></article>)}</div></section>

      <section className="color-section" id="cores"><div className="color-copy"><span className="eyebrow">{site.colorsSection.eyebrow}</span><h2>{site.colorsSection.title}</h2><p>{site.colorsSection.description}</p><div className="swatches" aria-label="Paleta de cores de exemplo">{site.colorsSection.swatches.map((color, index) => <i key={index} style={{ background: color }}/>)}</div><a href={`${whatsappBase}?text=${encodeURIComponent("Olá! Quero ajuda para encontrar a cor ideal para meu ambiente.")}`} target="_blank" rel="noreferrer" className="button light">{site.colorsSection.button} <Icon name="arrow"/></a></div><div className="color-image"><img className="dynamic-cover" src={site.colorsSection.image} alt={site.colorsSection.imageAlt}/></div></section>

      <section className="services" id="servicos"><span className="eyebrow dark">{site.servicesSection.eyebrow}</span><h2>{site.servicesSection.title}</h2><div className="service-grid">{site.servicesSection.items.map((service, index) => <article key={index}><b>{String(index + 1).padStart(2, "0")}</b><h3>{service.title}</h3><p>{service.description}</p></article>)}</div></section>

      <section className="contact" id="contato"><div><span className="eyebrow">{site.contactSection.eyebrow}</span><h2>{site.contactSection.title}</h2><p>{site.contactSection.description}</p></div><a className="whatsapp-cta" href={`${whatsappBase}?text=${encodeURIComponent(`Olá, ${site.identity.name} ${site.identity.subtitle}! Quero começar um orçamento.`)}`} target="_blank" rel="noreferrer"><span><Icon name="whatsapp"/></span><div><small>{site.contactSection.badge}</small><b>{site.contactSection.button}</b></div><Icon name="arrow"/></a></section>
    </main>

    <footer><Brand site={site} footer/><p>{site.footer.slogan}</p><small>© {new Date().getFullYear()} {site.identity.name} {site.identity.subtitle}. {site.footer.copyright}</small></footer>

    {drawer && <div className="drawer-backdrop" onMouseDown={() => setDrawer(false)}><aside className="drawer" onMouseDown={event => event.stopPropagation()} aria-label="Seu orçamento"><div className="drawer-header"><div><small>Seu orçamento</small><h2>{count} {count === 1 ? "item" : "itens"}</h2></div><button onClick={() => setDrawer(false)} aria-label="Fechar">×</button></div><div className="drawer-items">{!items.length && <div className="empty-cart"><Icon name="cart"/><h3>Seu orçamento está vazio</h3><p>Adicione os produtos e fale com a gente pelo WhatsApp.</p></div>}{items.map(item => <article key={item.id}><span style={{ background: item.color }}/><div><small>{item.size}</small><b>{item.name}</b><em>{money.format(item.price * item.quantity)}</em></div><div className="quantity"><button onClick={() => change(item.id, -1)}><Icon name="minus"/></button><b>{item.quantity}</b><button onClick={() => change(item.id, 1)}><Icon name="plus"/></button></div></article>)}</div>{items.length > 0 && <div className="drawer-footer"><div><span>Total estimado</span><strong>{money.format(total)}</strong></div><small>Valores sujeitos à confirmação de estoque e condições de pagamento.</small><button className="button whatsapp" onClick={checkout}><Icon name="whatsapp"/> Enviar pelo WhatsApp</button></div>}</aside></div>}
    {notice && <div className="toast" role="status"><Icon name="check"/>{notice}</div>}
  </div>;
}
