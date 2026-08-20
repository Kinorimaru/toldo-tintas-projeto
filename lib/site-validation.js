const HEX = /^#[0-9a-f]{6}$/i;
const PRODUCT_ID = /^[a-z0-9-]{1,60}$/;
const SAFE_IMAGE = /^(\/images\/[a-z0-9._/-]+|\/api\/media\/[a-zA-Z0-9._/-]+)$/;
const ICONS = new Set(["truck", "check", "shield"]);

export class ValidationError extends Error {}

function text(value, name, max, { allowEmpty = false } = {}) {
  if (typeof value !== "string") throw new ValidationError(`${name} precisa ser um texto.`);
  const clean = value.trim();
  if (!allowEmpty && !clean) throw new ValidationError(`${name} não pode ficar vazio.`);
  if (clean.length > max) throw new ValidationError(`${name} deve ter no máximo ${max} caracteres.`);
  return clean;
}

function object(value, name) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ValidationError(`${name} está inválido.`);
  return value;
}

function array(value, name, exact) {
  if (!Array.isArray(value) || (exact && value.length !== exact)) throw new ValidationError(`${name} está inválido.`);
  return value;
}

function imagePath(value, name) {
  const clean = text(value, name, 240);
  if (!SAFE_IMAGE.test(clean) || clean.includes("..")) throw new ValidationError(`${name} possui um endereço inválido.`);
  return clean;
}

export function slugify(value) {
  return String(value || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 52);
}

export function validateSiteData(input) {
  object(input, "Conteúdo");
  const identity = object(input.identity, "Identidade");
  const navigation = object(input.navigation, "Navegação");
  const hero = object(input.hero, "Banner principal");
  const productsSection = object(input.productsSection, "Seção de produtos");
  const colorsSection = object(input.colorsSection, "Seção de cores");
  const servicesSection = object(input.servicesSection, "Seção de serviços");
  const contactSection = object(input.contactSection, "Seção de contato");
  const footer = object(input.footer, "Rodapé");
  const colors = object(input.colors, "Cores do site");

  const whatsapp = String(identity.whatsapp || "").replace(/\D/g, "");
  if (!/^\d{10,15}$/.test(whatsapp)) throw new ValidationError("Informe o WhatsApp com código do país e DDD.");

  const clean = {
    identity: {
      name: text(identity.name, "Nome da loja", 30),
      subtitle: text(identity.subtitle, "Complemento do nome", 30),
      whatsapp
    },
    navigation: {},
    hero: {
      eyebrow: text(hero.eyebrow, "Chamada do banner", 90),
      title: text(hero.title, "Título do banner", 70),
      emphasis: text(hero.emphasis, "Destaque do banner", 70),
      description: text(hero.description, "Descrição do banner", 280),
      primaryButton: text(hero.primaryButton, "Botão principal", 40),
      secondaryButton: text(hero.secondaryButton, "Botão secundário", 50),
      proofValue: text(hero.proofValue, "Número em destaque", 30),
      proofLabel: text(hero.proofLabel, "Legenda do destaque", 50),
      image: imagePath(hero.image, "Imagem do banner"),
      imageAlt: text(hero.imageAlt, "Descrição da imagem do banner", 160)
    },
    benefits: array(input.benefits, "Benefícios", 3).map((item, index) => {
      object(item, `Benefício ${index + 1}`);
      return {
        icon: ICONS.has(item.icon) ? item.icon : ["truck", "check", "shield"][index],
        title: text(item.title, `Título do benefício ${index + 1}`, 55),
        description: text(item.description, `Descrição do benefício ${index + 1}`, 100)
      };
    }),
    productsSection: {
      eyebrow: text(productsSection.eyebrow, "Chamada de produtos", 60),
      title: text(productsSection.title, "Título de produtos", 90),
      description: text(productsSection.description, "Descrição de produtos", 260)
    },
    colorsSection: {
      eyebrow: text(colorsSection.eyebrow, "Chamada de cores", 60),
      title: text(colorsSection.title, "Título de cores", 90),
      description: text(colorsSection.description, "Descrição de cores", 260),
      button: text(colorsSection.button, "Botão de cores", 50),
      image: imagePath(colorsSection.image, "Imagem da seção de cores"),
      imageAlt: text(colorsSection.imageAlt, "Descrição da imagem de cores", 160),
      swatches: array(colorsSection.swatches, "Paleta", 5).map((color, index) => {
        if (!HEX.test(color)) throw new ValidationError(`Amostra de cor ${index + 1} está inválida.`);
        return color.toLowerCase();
      })
    },
    servicesSection: {
      eyebrow: text(servicesSection.eyebrow, "Chamada de serviços", 60),
      title: text(servicesSection.title, "Título de serviços", 90),
      items: array(servicesSection.items, "Serviços", 3).map((item, index) => {
        object(item, `Serviço ${index + 1}`);
        return {
          title: text(item.title, `Título do serviço ${index + 1}`, 70),
          description: text(item.description, `Descrição do serviço ${index + 1}`, 240)
        };
      })
    },
    contactSection: {
      eyebrow: text(contactSection.eyebrow, "Chamada de contato", 60),
      title: text(contactSection.title, "Título de contato", 100),
      description: text(contactSection.description, "Descrição de contato", 260),
      badge: text(contactSection.badge, "Legenda do WhatsApp", 50),
      button: text(contactSection.button, "Botão do WhatsApp", 50)
    },
    footer: {
      slogan: text(footer.slogan, "Frase do rodapé", 100),
      copyright: text(footer.copyright, "Direitos autorais", 100)
    },
    colors: {},
    products: []
  };

  for (const key of ["products", "colors", "services", "contact", "quote"]) {
    clean.navigation[key] = text(navigation[key], `Item de menu ${key}`, 30);
  }
  for (const key of ["navy", "ink", "cream", "paper", "orange", "sage", "green"]) {
    if (!HEX.test(colors[key])) throw new ValidationError(`A cor ${key} está inválida.`);
    clean.colors[key] = colors[key].toLowerCase();
  }

  const rawProducts = array(input.products, "Produtos");
  if (rawProducts.length > 100) throw new ValidationError("O catálogo aceita até 100 produtos.");
  const ids = new Set();
  clean.products = rawProducts.map((product, index) => {
    object(product, `Produto ${index + 1}`);
    const id = PRODUCT_ID.test(product.id) ? product.id : slugify(product.name);
    if (!id || ids.has(id)) throw new ValidationError(`O identificador do produto ${index + 1} está inválido ou repetido.`);
    const price = Number(product.price);
    if (!Number.isFinite(price) || price < 0 || price > 999999.99) throw new ValidationError(`O preço do produto ${index + 1} está inválido.`);
    if (!HEX.test(product.color)) throw new ValidationError(`A cor do produto ${index + 1} está inválida.`);
    ids.add(id);
    return {
      id,
      name: text(product.name, `Nome do produto ${index + 1}`, 80),
      category: text(product.category, `Categoria do produto ${index + 1}`, 50),
      size: text(product.size, `Tamanho do produto ${index + 1}`, 30),
      price: Number(price.toFixed(2)),
      color: product.color.toLowerCase(),
      tag: text(product.tag, `Selo do produto ${index + 1}`, 40, { allowEmpty: true }),
      description: text(product.description, `Descrição do produto ${index + 1}`, 220),
      active: product.active !== false
    };
  });
  return clean;
}

export function validateAdminIdentity(input) {
  object(input, "Administrador");
  const email = text(input.email, "E-mail", 160).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError("Informe um e-mail válido.");
  const name = text(input.name, "Nome", 80);
  return { email, name };
}

export function validatePassword(password) {
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    throw new ValidationError("A senha deve ter entre 12 e 128 caracteres.");
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    throw new ValidationError("Use letras maiúsculas e minúsculas, número e símbolo na senha.");
  }
  return password;
}
