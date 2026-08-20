"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const tabs = [
  ["loja", "Loja e contato"],
  ["inicio", "Página inicial"],
  ["produtos", "Produtos"],
  ["aparencia", "Cores e imagens"],
  ["seguranca", "Segurança"]
];

function Field({ label, hint, children }) {
  return <label className="admin-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function TextField({ label, value, onChange, maxLength = 160, multiline = false, hint, type = "text", autoComplete }) {
  const common = { value: value ?? "", onChange: event => onChange(event.target.value), maxLength, autoComplete };
  return <Field label={label} hint={hint}>{multiline ? <textarea {...common} rows="3"/> : <input {...common} type={type}/>}</Field>;
}

function Notice({ notice, clear }) {
  if (!notice) return null;
  return <div className={`admin-notice ${notice.type || "info"}`} role="status"><span>{notice.message}</span><button onClick={clear} aria-label="Fechar aviso">×</button></div>;
}

async function requestJson(path, options = {}) {
  const response = await fetch(path, { credentials: "same-origin", ...options });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || "Não foi possível concluir a operação.");
    error.status = response.status;
    throw error;
  }
  return payload;
}

function AuthShell({ title, subtitle, children }) {
  return <main className="auth-screen">
    <section className="auth-brand"><div className="admin-logo"><i/><i/><i/></div><b>TOLDO TINTAS</b><p>Administração simples, segura e sem código.</p></section>
    <section className="auth-card"><small>Área protegida</small><h1>{title}</h1><p>{subtitle}</p>{children}</section>
  </main>;
}

function Setup({ onComplete, notice, setNotice }) {
  const [step, setStep] = useState("account");
  const [form, setForm] = useState({ name: "", email: "", password: "", activationToken: "", code: "" });
  const [otp, setOtp] = useState(null);
  const [qr, setQr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!otp?.otpAuthUrl) return;
    import("qrcode").then(module => module.default.toDataURL(otp.otpAuthUrl, { width: 240, margin: 1, color: { dark: "#142d46", light: "#ffffff" } })).then(setQr).catch(() => setQr(""));
  }, [otp]);

  async function begin(event) {
    event.preventDefault(); setBusy(true); setNotice(null);
    try {
      const result = await requestJson("/api/admin/setup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      setOtp(result); setStep("totp");
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  async function confirm(event) {
    event.preventDefault(); setBusy(true); setNotice(null);
    try {
      const result = await requestJson("/api/admin/setup/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ activationToken: form.activationToken, code: form.code }) });
      onComplete(result);
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  if (step === "totp") return <AuthShell title="Ative a verificação em duas etapas" subtitle="Escaneie o QR Code no aplicativo autenticador e informe o código de seis dígitos.">
    <Notice notice={notice} clear={() => setNotice(null)}/>
    <form onSubmit={confirm} className="auth-form">
      <div className="qr-box">{qr ? <img src={qr} alt="QR Code para configurar o autenticador"/> : <span>Gerando QR Code…</span>}</div>
      <details><summary>Não consegue escanear?</summary><p>Cadastre esta chave manualmente:</p><code className="secret-code">{otp.secret}</code></details>
      <TextField label="Código do aplicativo" value={form.code} onChange={code => setForm({ ...form, code })} maxLength={8} autoComplete="one-time-code"/>
      <button className="admin-primary" disabled={busy}>{busy ? "Verificando…" : "Ativar e continuar"}</button>
    </form>
  </AuthShell>;

  return <AuthShell title="Configure o primeiro acesso" subtitle="Crie a conta responsável pela administração da loja. Você fará isso apenas uma vez.">
    <Notice notice={notice} clear={() => setNotice(null)}/>
    <form onSubmit={begin} className="auth-form">
      <TextField label="Seu nome" value={form.name} onChange={name => setForm({ ...form, name })} maxLength={80} autoComplete="name"/>
      <TextField label="Seu e-mail" type="email" value={form.email} onChange={email => setForm({ ...form, email })} autoComplete="email"/>
      <TextField label="Crie uma senha forte" type="password" value={form.password} onChange={password => setForm({ ...form, password })} maxLength={128} autoComplete="new-password" hint="Mínimo de 12 caracteres, com maiúscula, minúscula, número e símbolo."/>
      <TextField label="Chave de ativação" type="password" value={form.activationToken} onChange={activationToken => setForm({ ...form, activationToken })} maxLength={200} autoComplete="off" hint="Ela fica no arquivo privado de configuração criado na instalação."/>
      <button className="admin-primary" disabled={busy}>{busy ? "Preparando…" : "Criar acesso seguro"}</button>
    </form>
  </AuthShell>;
}

function InviteSetup({ token, onComplete, notice, setNotice, onCancel }) {
  const [step, setStep] = useState("account");
  const [form, setForm] = useState({ name: "", password: "", code: "" });
  const [otp, setOtp] = useState(null);
  const [qr, setQr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!otp?.otpAuthUrl) return;
    import("qrcode").then(module => module.default.toDataURL(otp.otpAuthUrl, { width: 240, margin: 1, color: { dark: "#142d46", light: "#ffffff" } })).then(setQr).catch(() => setQr(""));
  }, [otp]);

  async function begin(event) {
    event.preventDefault(); setBusy(true); setNotice(null);
    try {
      const result = await requestJson("/api/admin/invite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, name: form.name, password: form.password }) });
      setOtp(result); setStep("totp");
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  async function confirm(event) {
    event.preventDefault(); setBusy(true); setNotice(null);
    try {
      onComplete(await requestJson("/api/admin/invite/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, code: form.code }) }));
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  if (step === "totp") return <AuthShell title="Proteja sua nova conta" subtitle="Escaneie o QR Code no seu aplicativo autenticador e informe o código de seis dígitos.">
    <Notice notice={notice} clear={() => setNotice(null)}/>
    <form onSubmit={confirm} className="auth-form">
      <div className="qr-box">{qr ? <img src={qr} alt="QR Code para configurar o autenticador"/> : <span>Gerando QR Code…</span>}</div>
      <details><summary>Não consegue escanear?</summary><p>Cadastre esta chave manualmente:</p><code className="secret-code">{otp.secret}</code></details>
      <TextField label="Código do aplicativo" value={form.code} onChange={code => setForm({ ...form, code })} maxLength={8} autoComplete="one-time-code"/>
      <button className="admin-primary" disabled={busy}>{busy ? "Verificando…" : "Ativar minha conta"}</button>
    </form>
  </AuthShell>;

  return <AuthShell title="Aceite o convite" subtitle="Crie sua conta pessoal. Seu acesso será separado e protegido por autenticação em dois fatores.">
    <Notice notice={notice} clear={() => setNotice(null)}/>
    <form onSubmit={begin} className="auth-form">
      <TextField label="Seu nome" value={form.name} onChange={name => setForm({ ...form, name })} maxLength={80} autoComplete="name"/>
      <TextField label="Crie uma senha forte" type="password" value={form.password} onChange={password => setForm({ ...form, password })} maxLength={128} autoComplete="new-password" hint="Mínimo de 12 caracteres, com maiúscula, minúscula, número e símbolo."/>
      <button className="admin-primary" disabled={busy}>{busy ? "Preparando…" : "Continuar e configurar 2FA"}</button>
      <button type="button" className="admin-secondary" onClick={onCancel}>Voltar ao login</button>
    </form>
  </AuthShell>;
}

function Login({ onLogin, notice, setNotice }) {
  const [form, setForm] = useState({ email: "", password: "", code: "" });
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setNotice(null);
    try { onLogin(await requestJson("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) })); }
    catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }
  return <AuthShell title="Entre no administrativo" subtitle="Use sua senha e o código atual do aplicativo autenticador.">
    <Notice notice={notice} clear={() => setNotice(null)}/>
    <form onSubmit={submit} className="auth-form">
      <TextField label="E-mail" type="email" value={form.email} onChange={email => setForm({ ...form, email })} autoComplete="email"/>
      <TextField label="Senha" type="password" value={form.password} onChange={password => setForm({ ...form, password })} autoComplete="current-password"/>
      <TextField label="Código de seis dígitos" value={form.code} onChange={code => setForm({ ...form, code })} maxLength={14} autoComplete="one-time-code" hint="Você também pode usar um código de recuperação."/>
      <button className="admin-primary" disabled={busy}>{busy ? "Entrando…" : "Entrar com segurança"}</button>
    </form>
  </AuthShell>;
}

function RecoveryCodes({ codes, onContinue }) {
  const [saved, setSaved] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(codes.join("\n"));
    setSaved(true);
  }
  function download() {
    const blob = new Blob([`Códigos de recuperação — Toldo Tintas\n\n${codes.join("\n")}\n\nCada código funciona uma única vez.`], { type: "text/plain" });
    const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = "toldo-tintas-codigos-recuperacao.txt"; link.click(); URL.revokeObjectURL(link.href);
    setSaved(true);
  }
  return <AuthShell title="Guarde seus códigos de recuperação" subtitle="Eles permitem entrar caso você perca o celular. Cada código funciona uma única vez.">
    <div className="recovery-grid">{codes.map(code => <code key={code}>{code}</code>)}</div>
    <div className="button-row"><button className="admin-secondary" onClick={copy}>Copiar códigos</button><button className="admin-secondary" onClick={download}>Baixar arquivo</button></div>
    <label className="confirm-check"><input type="checkbox" checked={saved} onChange={event => setSaved(event.target.checked)}/> Salvei os códigos em um lugar seguro.</label>
    <button className="admin-primary" disabled={!saved} onClick={onContinue}>Abrir o painel administrativo</button>
  </AuthShell>;
}

function MiniPreview({ data }) {
  return <aside className="live-preview" style={{ "--preview-navy": data.colors.navy, "--preview-orange": data.colors.orange, "--preview-paper": data.colors.paper }}>
    <div className="preview-label"><b>Prévia</b><span>Atualiza enquanto você edita</span></div>
    <div className="preview-site">
      <header><b>{data.identity.name}</b><small>{data.identity.subtitle}</small></header>
      <div className="preview-hero" style={{ backgroundImage: `linear-gradient(90deg,rgba(10,25,40,.9),rgba(10,25,40,.15)),url(${data.hero.image})` }}>
        <small>{data.hero.eyebrow}</small><h2>{data.hero.title}<em>{data.hero.emphasis}</em></h2><p>{data.hero.description}</p><button>{data.hero.primaryButton}</button>
      </div>
      <div className="preview-products"><h3>{data.productsSection.title}</h3><div>{data.products.filter(item => item.active !== false).slice(0, 3).map(item => <span key={item.id} style={{ borderTopColor: item.color }}><b>{item.name}</b><small>R$ {Number(item.price).toFixed(2).replace(".", ",")}</small></span>)}</div></div>
    </div>
  </aside>;
}

function Dashboard({ auth, onLogout, notice, setNotice }) {
  const [workspace, setWorkspace] = useState(null);
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("loja");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [security, setSecurity] = useState({ currentPassword: "", newPassword: "", code: "", password: "" });
  const [newCodes, setNewCodes] = useState(null);
  const [access, setAccess] = useState(null);
  const [inviteForm, setInviteForm] = useState({ email: "", password: "", code: "" });
  const [inviteLink, setInviteLink] = useState("");

  useEffect(() => { requestJson("/api/admin/data").then(result => { setWorkspace(result); setData(result.draft); }).catch(error => setNotice({ type: "error", message: error.message })); }, [setNotice]);
  useEffect(() => {
    if (auth.admin.role !== "owner") return;
    requestJson("/api/admin/collaborators").then(setAccess).catch(error => setNotice({ type: "error", message: error.message }));
  }, [auth.admin.role, setNotice]);

  function update(path, value) {
    setData(current => {
      const next = JSON.parse(JSON.stringify(current));
      let target = next;
      path.slice(0, -1).forEach(key => { target = target[key]; });
      target[path.at(-1)] = value;
      return next;
    });
    setDirty(true);
  }

  async function api(path, options = {}) {
    try {
      return await requestJson(path, { ...options, headers: { ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }), "x-csrf-token": auth.csrfToken, ...(options.headers || {}) } });
    } catch (error) {
      if (error.status === 401) onLogout(true);
      throw error;
    }
  }

  async function save(showNotice = true) {
    setBusy(true);
    try {
      const result = await api("/api/admin/data", { method: "PUT", body: JSON.stringify(data) });
      setDirty(false); setWorkspace(current => ({ ...current, draftUpdatedAt: result.draftUpdatedAt }));
      if (showNotice) setNotice({ type: "success", message: "Rascunho salvo. A loja pública ainda não foi alterada." });
      return true;
    } catch (error) { setNotice({ type: "error", message: error.message }); return false; }
    finally { setBusy(false); }
  }

  async function publish() {
    if (dirty && !await save(false)) return;
    setBusy(true);
    try {
      const result = await api("/api/admin/publish", { method: "POST" });
      setWorkspace(current => ({ ...current, publishedAt: result.publishedAt, published: result.published }));
      setNotice({ type: "success", message: "Alterações publicadas na loja com sucesso." });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  async function upload(target, file) {
    if (!file) return;
    const form = new FormData(); form.append("image", file);
    setBusy(true);
    try {
      const result = await api("/api/admin/media", { method: "POST", body: form });
      update(target, result.url); setNotice({ type: "success", message: "Imagem enviada. Salve e publique quando estiver pronto." });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  function addProduct() {
    update(["products"], [...data.products, { id: "", name: "Novo produto", category: "Tintas", size: "3,6 L", price: 0, color: data.colors.orange, tag: "", description: "Descreva o produto.", active: true }]);
  }

  function productChange(index, key, value) { update(["products", index, key], value); }
  function removeProduct(index) { if (confirm("Remover este produto do catálogo?")) update(["products"], data.products.filter((_, itemIndex) => itemIndex !== index)); }

  async function changePassword(event) {
    event.preventDefault(); setBusy(true);
    try { await api("/api/admin/password", { method: "PUT", body: JSON.stringify(security) }); setNotice({ type: "success", message: "Senha alterada. Entre novamente." }); onLogout(true); }
    catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  async function renewCodes(event) {
    event.preventDefault(); setBusy(true);
    try { const result = await api("/api/admin/recovery-codes", { method: "POST", body: JSON.stringify({ password: security.password, code: security.code }) }); setNewCodes(result.recoveryCodes); }
    catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  async function refreshAccess() {
    if (auth.admin.role !== "owner") return;
    setAccess(await api("/api/admin/collaborators"));
  }

  async function createInvite(event) {
    event.preventDefault(); setBusy(true); setInviteLink("");
    try {
      const result = await api("/api/admin/collaborators", { method: "POST", body: JSON.stringify(inviteForm) });
      setInviteLink(window.location.origin + "/admin#convite=" + result.token);
      setInviteForm({ email: "", password: "", code: "" });
      await refreshAccess();
      setNotice({ type: "success", message: "Convite criado. Copie o link e envie diretamente ao colaborador." });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  async function copyInvite() {
    await navigator.clipboard.writeText(inviteLink);
    setNotice({ type: "success", message: "Link de convite copiado." });
  }

  async function removeAccess(kind, id) {
    if (!inviteForm.password || !inviteForm.code) {
      setNotice({ type: "error", message: "Informe sua senha e o código atual do autenticador para remover um acesso." });
      return;
    }
    if (!confirm(kind === "invitation" ? "Revogar este convite?" : "Remover o acesso deste colaborador?")) return;
    setBusy(true);
    try {
      const body = { password: inviteForm.password, code: inviteForm.code, ...(kind === "invitation" ? { invitationId: id } : { adminId: id }) };
      await api("/api/admin/collaborators", { method: "DELETE", body: JSON.stringify(body) });
      setInviteForm(current => ({ ...current, password: "", code: "" }));
      await refreshAccess();
      setNotice({ type: "success", message: kind === "invitation" ? "Convite revogado." : "Acesso removido." });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  if (!data) return <main className="admin-loading"><div className="spinner"/><p>Carregando o administrativo…</p></main>;

  return <main className="admin-app">
    <aside className="admin-sidebar">
      <Link className="admin-brand" href="/"><span className="admin-logo"><i/><i/><i/></span><span><b>TOLDO</b><small>TINTAS</small></span></Link>
      <nav>{tabs.map(([key, label]) => <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>)}</nav>
      <div className="admin-user"><span>{auth.admin.name.slice(0, 1).toUpperCase()}</span><div><b>{auth.admin.name}</b><small>{auth.admin.role === "owner" ? "Proprietário" : "Colaborador"} · {auth.admin.email}</small></div><button onClick={() => onLogout(false)} title="Sair">↪</button></div>
    </aside>
    <section className="admin-workspace">
      <header className="admin-topbar"><div><small>Painel administrativo</small><h1>{tabs.find(item => item[0] === tab)?.[1]}</h1></div><div className="top-actions"><a href="/" target="_blank">Abrir loja ↗</a><button className="admin-secondary" onClick={() => save()} disabled={!dirty || busy}>{busy ? "Aguarde…" : "Salvar rascunho"}</button><button className="admin-primary compact" onClick={publish} disabled={busy}>Publicar alterações</button></div></header>
      <Notice notice={notice} clear={() => setNotice(null)}/>
      {dirty && <div className="unsaved">Você tem alterações ainda não salvas.</div>}
      <div className="editor-layout"><section className="editor-content">
        {tab === "loja" && <>
          <div className="editor-card"><h2>Identidade da loja</h2><p>Essas informações aparecem no cabeçalho e no rodapé.</p><div className="form-grid two"><TextField label="Nome principal" value={data.identity.name} onChange={value => update(["identity", "name"], value)} maxLength={30}/><TextField label="Complemento" value={data.identity.subtitle} onChange={value => update(["identity", "subtitle"], value)} maxLength={30}/></div><TextField label="WhatsApp da loja" value={data.identity.whatsapp} onChange={value => update(["identity", "whatsapp"], value)} maxLength={20} hint="Use código do país + DDD + número. Exemplo: 5511999999999."/></div>
          <div className="editor-card"><h2>Menu</h2><p>Troque os nomes sem alterar o destino de cada botão.</p><div className="form-grid two">{Object.entries(data.navigation).map(([key, value]) => <TextField key={key} label={{ products: "Produtos", colors: "Cores", services: "Serviços", contact: "Contato", quote: "Orçamento" }[key]} value={value} onChange={next => update(["navigation", key], next)} maxLength={30}/>)}</div></div>
          <div className="editor-card"><h2>Rodapé</h2><TextField label="Frase da marca" value={data.footer.slogan} onChange={value => update(["footer", "slogan"], value)}/><TextField label="Texto de direitos" value={data.footer.copyright} onChange={value => update(["footer", "copyright"], value)}/></div>
        </>}
        {tab === "inicio" && <>
          <div className="editor-card"><h2>Banner principal</h2><TextField label="Chamada pequena" value={data.hero.eyebrow} onChange={value => update(["hero", "eyebrow"], value)}/><div className="form-grid two"><TextField label="Título" value={data.hero.title} onChange={value => update(["hero", "title"], value)}/><TextField label="Trecho em destaque" value={data.hero.emphasis} onChange={value => update(["hero", "emphasis"], value)}/></div><TextField label="Descrição" multiline value={data.hero.description} onChange={value => update(["hero", "description"], value)} maxLength={280}/><div className="form-grid two"><TextField label="Botão principal" value={data.hero.primaryButton} onChange={value => update(["hero", "primaryButton"], value)}/><TextField label="Botão de atendimento" value={data.hero.secondaryButton} onChange={value => update(["hero", "secondaryButton"], value)}/><TextField label="Número em destaque" value={data.hero.proofValue} onChange={value => update(["hero", "proofValue"], value)}/><TextField label="Legenda do número" value={data.hero.proofLabel} onChange={value => update(["hero", "proofLabel"], value)}/></div></div>
          <div className="editor-card"><h2>Benefícios</h2>{data.benefits.map((item, index) => <div className="repeater" key={index}><b>Benefício {index + 1}</b><div className="form-grid two"><TextField label="Título" value={item.title} onChange={value => update(["benefits", index, "title"], value)}/><TextField label="Descrição" value={item.description} onChange={value => update(["benefits", index, "description"], value)}/></div></div>)}</div>
          <div className="editor-card"><h2>Seção de produtos</h2><TextField label="Chamada pequena" value={data.productsSection.eyebrow} onChange={value => update(["productsSection", "eyebrow"], value)}/><TextField label="Título" value={data.productsSection.title} onChange={value => update(["productsSection", "title"], value)}/><TextField label="Descrição" multiline value={data.productsSection.description} onChange={value => update(["productsSection", "description"], value)} maxLength={260}/></div>
          <div className="editor-card"><h2>Seção de cores</h2><TextField label="Chamada pequena" value={data.colorsSection.eyebrow} onChange={value => update(["colorsSection", "eyebrow"], value)}/><TextField label="Título" value={data.colorsSection.title} onChange={value => update(["colorsSection", "title"], value)}/><TextField label="Descrição" multiline value={data.colorsSection.description} onChange={value => update(["colorsSection", "description"], value)} maxLength={260}/><TextField label="Texto do botão" value={data.colorsSection.button} onChange={value => update(["colorsSection", "button"], value)}/></div>
          <div className="editor-card"><h2>Serviços</h2><TextField label="Chamada pequena" value={data.servicesSection.eyebrow} onChange={value => update(["servicesSection", "eyebrow"], value)}/><TextField label="Título" value={data.servicesSection.title} onChange={value => update(["servicesSection", "title"], value)}/>{data.servicesSection.items.map((item, index) => <div className="repeater" key={index}><b>Serviço {index + 1}</b><TextField label="Título" value={item.title} onChange={value => update(["servicesSection", "items", index, "title"], value)}/><TextField label="Descrição" multiline value={item.description} onChange={value => update(["servicesSection", "items", index, "description"], value)} maxLength={240}/></div>)}</div>
          <div className="editor-card"><h2>Contato</h2><TextField label="Chamada pequena" value={data.contactSection.eyebrow} onChange={value => update(["contactSection", "eyebrow"], value)}/><TextField label="Título" value={data.contactSection.title} onChange={value => update(["contactSection", "title"], value)}/><TextField label="Descrição" multiline value={data.contactSection.description} onChange={value => update(["contactSection", "description"], value)} maxLength={260}/><div className="form-grid two"><TextField label="Legenda do WhatsApp" value={data.contactSection.badge} onChange={value => update(["contactSection", "badge"], value)}/><TextField label="Texto do botão" value={data.contactSection.button} onChange={value => update(["contactSection", "button"], value)}/></div></div>
        </>}
        {tab === "produtos" && <div className="editor-card products-editor"><div className="card-heading"><div><h2>Catálogo</h2><p>Cadastre produtos e controle o que aparece na loja.</p></div><button className="admin-secondary" onClick={addProduct}>+ Novo produto</button></div>{data.products.map((product, index) => <details className="product-editor" key={`${product.id}-${index}`} open={index === 0}><summary><i style={{ background: product.color }}/><span><b>{product.name || "Produto sem nome"}</b><small>{product.category} · R$ {Number(product.price || 0).toFixed(2).replace(".", ",")}</small></span><em>{product.active !== false ? "Visível" : "Oculto"}</em></summary><div className="product-fields"><div className="form-grid two"><TextField label="Nome" value={product.name} onChange={value => productChange(index, "name", value)} maxLength={80}/><TextField label="Identificador" value={product.id} onChange={value => productChange(index, "id", value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} maxLength={60} hint="Sem espaços ou acentos."/><TextField label="Categoria" value={product.category} onChange={value => productChange(index, "category", value)} maxLength={50}/><TextField label="Tamanho / volume" value={product.size} onChange={value => productChange(index, "size", value)} maxLength={30}/><TextField label="Preço" type="number" value={product.price} onChange={value => productChange(index, "price", value)} maxLength={12}/><Field label="Cor da embalagem"><input type="color" value={product.color} onChange={event => productChange(index, "color", event.target.value)}/></Field><TextField label="Selo" value={product.tag} onChange={value => productChange(index, "tag", value)} maxLength={40}/></div><TextField label="Descrição" multiline value={product.description} onChange={value => productChange(index, "description", value)} maxLength={220}/><div className="product-controls"><label><input type="checkbox" checked={product.active !== false} onChange={event => productChange(index, "active", event.target.checked)}/> Mostrar este produto na loja</label><button className="danger-link" onClick={() => removeProduct(index)}>Remover produto</button></div></div></details>)}</div>}
        {tab === "aparencia" && <>
          <div className="editor-card"><h2>Cores da marca</h2><p>Escolha visualmente ou cole um código hexadecimal.</p><div className="color-grid">{Object.entries(data.colors).map(([key, value]) => <Field key={key} label={{ navy: "Azul principal", ink: "Textos", cream: "Creme", paper: "Fundo", orange: "Destaque", sage: "Verde acinzentado", green: "WhatsApp" }[key]}><div className="color-control"><input type="color" value={value} onChange={event => update(["colors", key], event.target.value)}/><input value={value} maxLength="7" onChange={event => update(["colors", key], event.target.value)}/></div></Field>)}</div></div>
          <div className="editor-card"><h2>Imagens</h2><p>Formatos aceitos: JPG, PNG ou WebP, com até 5 MB.</p><div className="image-editor"><img src={data.hero.image} alt="Banner atual"/><div><b>Banner principal</b><small>{data.hero.image}</small><label className="upload-button">Trocar imagem<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => upload(["hero", "image"], event.target.files?.[0])}/></label><TextField label="Descrição para acessibilidade" value={data.hero.imageAlt} onChange={value => update(["hero", "imageAlt"], value)} maxLength={160}/></div></div><div className="image-editor"><img src={data.colorsSection.image} alt="Imagem atual da seção de cores"/><div><b>Ambiente da seção de cores</b><small>{data.colorsSection.image}</small><label className="upload-button">Trocar imagem<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => upload(["colorsSection", "image"], event.target.files?.[0])}/></label><TextField label="Descrição para acessibilidade" value={data.colorsSection.imageAlt} onChange={value => update(["colorsSection", "imageAlt"], value)} maxLength={160}/></div></div></div>
          <div className="editor-card"><h2>Paleta ilustrativa</h2><div className="swatch-editor">{data.colorsSection.swatches.map((color, index) => <Field key={index} label={`Amostra ${index + 1}`}><div className="color-control"><input type="color" value={color} onChange={event => update(["colorsSection", "swatches", index], event.target.value)}/><input value={color} maxLength="7" onChange={event => update(["colorsSection", "swatches", index], event.target.value)}/></div></Field>)}</div></div>
        </>}
        {tab === "seguranca" && <>
          <div className="editor-card security-card"><h2>Proteção ativa</h2><div className="security-ok"><span>✓</span><div><b>Autenticação em dois fatores ativada</b><p>Senha e código temporário são exigidos em todos os logins.</p></div></div></div>
          <form className="editor-card" onSubmit={changePassword}><h2>Trocar senha</h2><TextField label="Senha atual" type="password" value={security.currentPassword} onChange={value => setSecurity({ ...security, currentPassword: value })} autoComplete="current-password"/><TextField label="Nova senha" type="password" value={security.newPassword} onChange={value => setSecurity({ ...security, newPassword: value })} autoComplete="new-password" hint="Mínimo de 12 caracteres, com maiúscula, minúscula, número e símbolo."/><TextField label="Código do autenticador" value={security.code} onChange={value => setSecurity({ ...security, code: value })} autoComplete="one-time-code"/><button className="admin-primary compact" disabled={busy}>Trocar senha e sair</button></form>
          <form className="editor-card" onSubmit={renewCodes}><h2>Novos códigos de recuperação</h2><p>Ao gerar novos códigos, os anteriores deixam de funcionar.</p><div className="form-grid two"><TextField label="Senha" type="password" value={security.password} onChange={value => setSecurity({ ...security, password: value })}/><TextField label="Código do autenticador" value={security.code} onChange={value => setSecurity({ ...security, code: value })}/></div><button className="admin-secondary" disabled={busy}>Gerar novos códigos</button>{newCodes && <div className="recovery-grid inline">{newCodes.map(code => <code key={code}>{code}</code>)}</div>}</form>
          {auth.admin.role === "owner" && <div className="editor-card collaborators-card">
            <h2>Colaboradores</h2>
            <p>Crie um convite individual. A pessoa definirá a própria senha e ativará o próprio 2FA. O link expira em 72 horas e funciona uma única vez.</p>
            <form onSubmit={createInvite} className="collaborator-invite">
              <TextField label="E-mail do colaborador" type="email" value={inviteForm.email} onChange={email => setInviteForm({ ...inviteForm, email })} autoComplete="off"/>
              <div className="form-grid two">
                <TextField label="Sua senha" type="password" value={inviteForm.password} onChange={password => setInviteForm({ ...inviteForm, password })} autoComplete="current-password"/>
                <TextField label="Seu código 2FA" value={inviteForm.code} onChange={code => setInviteForm({ ...inviteForm, code })} maxLength={8} autoComplete="one-time-code"/>
              </div>
              <button className="admin-primary compact" disabled={busy}>Criar convite seguro</button>
            </form>
            {inviteLink && <div className="invite-link"><div><b>Link pronto para compartilhar</b><code>{inviteLink}</code></div><button className="admin-secondary" onClick={copyInvite}>Copiar link</button></div>}
            <div className="access-list">
              <h3>Contas com acesso</h3>
              {access?.admins?.map(item => <div key={item.id} className="access-row"><span>{item.name.slice(0, 1).toUpperCase()}</span><p><b>{item.name}</b><small>{item.email} · {item.role === "owner" ? "Proprietário" : "Colaborador"}</small></p>{item.role !== "owner" && <button className="danger-link" onClick={() => removeAccess("admin", item.id)}>Remover</button>}</div>)}
              {access?.invitations?.length > 0 && <><h3>Convites pendentes</h3>{access.invitations.map(item => <div key={item.id} className="access-row pending"><span>✉</span><p><b>{item.email}</b><small>Expira em {new Date(item.expiresAt).toLocaleString("pt-BR")}</small></p><button className="danger-link" onClick={() => removeAccess("invitation", item.id)}>Revogar</button></div>)}</>}
            </div>
          </div>}
          {auth.admin.role === "owner" && <div className="editor-card"><h2>Histórico recente</h2><div className="audit-list">{workspace.audit.map((item, index) => <div key={`${item.at}-${index}`}><span>✓</span><p><b>{item.action}</b><small>{new Date(item.at).toLocaleString("pt-BR")} · {item.actor}</small></p></div>)}</div></div>}
        </>}
      </section><MiniPreview data={data}/></div>
    </section>
  </main>;
}

export default function AdminPage() {
  const [status, setStatus] = useState(null);
  const [auth, setAuth] = useState(null);
  const [recoveryCodes, setRecoveryCodes] = useState(null);
  const [notice, setNotice] = useState(null);
  const [inviteToken, setInviteToken] = useState("");

  useEffect(() => {
    const match = window.location.hash.match(/^#convite=([A-Za-z0-9_-]{20,200})$/);
    if (match) Promise.resolve(match[1]).then(setInviteToken);
    requestJson("/api/admin/status").then(result => { setStatus(result); if (result.authenticated) setAuth({ admin: result.admin, csrfToken: result.csrfToken }); }).catch(error => setNotice({ type: "error", message: error.message }));
  }, []);

  function authenticated(result) {
    setAuth({ admin: result.admin, csrfToken: result.csrfToken });
    if (result.recoveryCodes) setRecoveryCodes(result.recoveryCodes);
    if (inviteToken) {
      window.history.replaceState(null, "", "/admin");
      setInviteToken("");
    }
    setStatus(current => ({ ...current, needsSetup: false, authenticated: true }));
  }

  async function logout(expired = false) {
    if (!expired && auth) await requestJson("/api/admin/logout", { method: "POST", headers: { "x-csrf-token": auth.csrfToken } }).catch(() => {});
    setAuth(null); setRecoveryCodes(null); setStatus(current => ({ ...current, authenticated: false }));
    if (expired) setNotice({ type: "info", message: "Sua sessão expirou. Entre novamente." });
  }

  if (!status) return <main className="admin-loading"><div className="spinner"/><p>Verificando segurança…</p></main>;
  if (inviteToken && !auth) return <InviteSetup token={inviteToken} onComplete={authenticated} notice={notice} setNotice={setNotice} onCancel={() => { window.history.replaceState(null, "", "/admin"); setInviteToken(""); setNotice(null); }}/>;
  if (status.needsSetup && !auth) return <Setup onComplete={authenticated} notice={notice} setNotice={setNotice}/>;
  if (!auth) return <Login onLogin={authenticated} notice={notice} setNotice={setNotice}/>;
  if (recoveryCodes) return <RecoveryCodes codes={recoveryCodes} onContinue={() => setRecoveryCodes(null)}/>;
  return <Dashboard auth={auth} onLogout={logout} notice={notice} setNotice={setNotice}/>;
}
